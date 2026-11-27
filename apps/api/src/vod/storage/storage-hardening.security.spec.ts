import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  symlink,
  stat,
  rm,
} from "node:fs/promises";

import { tmpdir } from "node:os";
import path from "node:path";

import { LocalObjectStorage } from "./local-object-storage";

import {
  assertSafeObjectKey,
} from "./object-storage.types";

import {
  TicketAttachmentStorage,
} from "../../tickets/attachment-storage";

describe("Storage path and permission security", () => {
  let root: string;
  let masters: string;
  let attachments: string;
  let outside: string;

  beforeEach(async () => {
    root = await mkdtemp(
      path.join(tmpdir(), "dxcode-storage-security-"),
    );

    masters = path.join(root, "masters");
    attachments = path.join(root, "attachments");
    outside = path.join(root, "outside");

    await Promise.all([
      mkdir(masters),
      mkdir(attachments),
      mkdir(outside),
    ]);

    vi.stubEnv("VIDEO_MASTER_ROOT", masters);
    vi.stubEnv("TICKET_ATTACHMENT_ROOT", attachments);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();

    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  it.each([
    "",
    "../outside.txt",
    "/absolute.txt",
    "a/../b.txt",
    "a\\b.txt",
    "a//b.txt",
    "a/./b.txt",
    "a/\0b.txt",
    "a/\nb.txt",
    "a/\rb.txt",
    "a/".repeat(600),
  ])("rejects invalid object key: %j", (key) => {
    expect(() =>
      assertSafeObjectKey(key),
    ).toThrow("INVALID_OBJECT_KEY");
  });

  it("accepts an ordinary storage key", () => {
    expect(() =>
      assertSafeObjectKey(
        "courses/c1/assets/a1/source.mp4",
      ),
    ).not.toThrow();
  });

  it("rejects master writes through directory symlinks", async () => {
    await symlink(
      outside,
      path.join(masters, "redirect"),
    );

    await expect(
      new LocalObjectStorage().put("master", {
        objectKey: "redirect/test.txt",
        body: Buffer.from("test"),
      }),
    ).rejects.toThrow();
  });

  it("rejects master reads through directory symlinks", async () => {
    await writeFile(
      path.join(outside, "private.txt"),
      "synthetic private data",
    );

    await symlink(
      outside,
      path.join(masters, "redirect"),
    );

    await expect(
      new LocalObjectStorage().get(
        "master",
        "redirect/private.txt",
      ),
    ).rejects.toThrow();
  });

  it("rejects symlink upload sources", async () => {
    const source = path.join(outside, "source.txt");
    const link = path.join(root, "source-link");

    await writeFile(source, "synthetic source");
    await symlink(source, link);

    await expect(
      new LocalObjectStorage().putFile(
        "master",
        "course/source.txt",
        link,
      ),
    ).rejects.toThrow();
  });

  it("writes private master files with mode 0600", async () => {
    const store = new LocalObjectStorage();

    await store.put("master", {
      objectKey: "course/source.txt",
      body: Buffer.from("private master"),
    });

    const info = await stat(
      path.join(masters, "course/source.txt"),
    );

    expect(info.mode & 0o777).toBe(0o600);
  });

  it("streams private files with mode 0600", async () => {
    const source = path.join(root, "source");

    await writeFile(source, "streaming test");

    await new LocalObjectStorage().putFile(
      "master",
      "course/stream.txt",
      source,
    );

    const info = await stat(
      path.join(masters, "course/stream.txt"),
    );

    expect(info.mode & 0o777).toBe(0o600);
  });

  it("does not overwrite an existing object", async () => {
    const store = new LocalObjectStorage();

    await store.put("master", {
      objectKey: "course/source.txt",
      body: Buffer.from("original"),
    });

    await expect(
      store.put("master", {
        objectKey: "course/source.txt",
        body: Buffer.from("replacement"),
      }),
    ).rejects.toThrow();

    expect(
      await readFile(
        path.join(masters, "course/source.txt"),
        "utf8",
      ),
    ).toBe("original");
  });

  it("rejects ticket directory symlinks", async () => {
    await mkdir(
      path.join(attachments, "tickets"),
    );

    await symlink(
      outside,
      path.join(attachments, "tickets/redirect"),
    );

    await expect(
      new TicketAttachmentStorage().put(
        "tickets/redirect/test.txt",
        Buffer.from("test"),
      ),
    ).rejects.toThrow();
  });

  it("rejects ticket reads through symlinks", async () => {
    await mkdir(
      path.join(attachments, "tickets"),
    );

    await writeFile(
      path.join(outside, "private.txt"),
      "synthetic private data",
    );

    await symlink(
      outside,
      path.join(attachments, "tickets/redirect"),
    );

    await expect(
      new TicketAttachmentStorage().get(
        "tickets/redirect/private.txt",
      ),
    ).rejects.toThrow();
  });

  it("writes private attachments with mode 0600", async () => {
    const store = new TicketAttachmentStorage();

    await store.put(
      "tickets/t1/file.txt",
      Buffer.from("private attachment"),
    );

    const info = await stat(
      path.join(attachments, "tickets/t1/file.txt"),
    );

    expect(info.mode & 0o777).toBe(0o600);
  });

  it("preserves legitimate ticket reads and writes", async () => {
    const store = new TicketAttachmentStorage();

    await store.put(
      "tickets/t1/file.txt",
      Buffer.from("test attachment"),
    );

    expect(
      (
        await store.get("tickets/t1/file.txt")
      ).toString(),
    ).toBe("test attachment");
  });
});
