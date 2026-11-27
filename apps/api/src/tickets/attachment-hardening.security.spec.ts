import {
  describe,
  expect,
  it,
  vi,
  afterEach,
} from "vitest";

import {
  assertAllowedAttachment,
  assertAttachmentMagicBytes,
  decodeBase64Payload,
  TICKET_ATTACHMENT_MAX_BYTES,
} from "./attachment-rules";

import {
  assertAttachmentContentSafe,
} from "./attachment-scan";

import {
  ClamAvScanner,
} from "./clamav.scanner";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("Strict attachment decoding", () => {
  it("accepts canonical base64", () => {
    expect(
      decodeBase64Payload("aGVsbG8=")
        .toString(),
    ).toBe("hello");
  });

  it("accepts valid unpadded base64", () => {
    expect(
      decodeBase64Payload("aGVsbG8")
        .toString(),
    ).toBe("hello");
  });

  it("accepts a valid data URL", () => {
    expect(
      decodeBase64Payload(
        "data:text/plain;base64,aGVsbG8=",
      ).toString(),
    ).toBe("hello");
  });

  it.each([
    "",
    "!",
    "a",
    "====",
    "YWJj!!!!",
    "YW Jj",
    "YQ===",
    "YR==",
    "YQ=",
  ])("rejects malformed base64: %s", (value) => {
    expect(() =>
      decodeBase64Payload(value),
    ).toThrow();
  });

  it("rejects decoded data above the limit", () => {
    const oversized = Buffer.alloc(
      TICKET_ATTACHMENT_MAX_BYTES + 1,
    ).toString("base64");

    expect(() =>
      decodeBase64Payload(oversized),
    ).toThrow();
  });

  it.each([
    NaN,
    Infinity,
    -1,
    0,
    1.5,
    TICKET_ATTACHMENT_MAX_BYTES + 1,
  ])("rejects invalid attachment size: %s", (size) => {
    expect(() =>
      assertAllowedAttachment({
        contentType: "text/plain",
        fileName: "example.txt",
        sizeBytes: size,
      }),
    ).toThrow();
  });
});

describe("Attachment content validation", () => {
  it("accepts a correct PNG signature", () => {
    expect(() =>
      assertAttachmentMagicBytes(
        "image/png",
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47,
          0x0d, 0x0a, 0x1a, 0x0a,
        ]),
      ),
    ).not.toThrow();
  });

  it("rejects an incomplete PNG signature", () => {
    expect(() =>
      assertAttachmentMagicBytes(
        "image/png",
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47,
          0, 0, 0, 0,
        ]),
      ),
    ).toThrow();
  });

  it("accepts Persian UTF-8 text", () => {
    expect(() =>
      assertAttachmentMagicBytes(
        "text/plain",
        Buffer.from("متن آزمایشی"),
      ),
    ).not.toThrow();
  });

  it("rejects invalid UTF-8 as text", () => {
    expect(() =>
      assertAttachmentMagicBytes(
        "text/plain",
        Buffer.from([0xff, 0xfe, 0xff]),
      ),
    ).toThrow();
  });

  it("scans beyond the initial 64 KiB", () => {
    const bytes = Buffer.concat([
      Buffer.alloc(80 * 1024, 0x20),
      Buffer.from(
        "EICAR-STANDARD-ANTIVIRUS-TEST-FILE",
      ),
    ]);

    expect(() =>
      assertAttachmentContentSafe(
        "text/plain",
        bytes,
      ),
    ).toThrow();
  });

  it("rejects late active PDF markers", () => {
    const bytes = Buffer.concat([
      Buffer.from("%PDF-1.7\n"),
      Buffer.alloc(80 * 1024, 0x20),
      Buffer.from("/JavaScript"),
    ]);

    expect(() =>
      assertAttachmentContentSafe(
        "application/pdf",
        bytes,
      ),
    ).toThrow();
  });

  it("accepts a large benign text attachment", () => {
    const bytes = Buffer.alloc(
      100 * 1024,
      0x61,
    );

    expect(() =>
      assertAttachmentContentSafe(
        "text/plain",
        bytes,
      ),
    ).not.toThrow();
  });
});

describe("ClamAV fail-closed policy", () => {
  const bytes = Buffer.from("synthetic test");

  it("rejects disabled scanner when required", async () => {
    vi.stubEnv("CLAMAV_ENABLED", "false");
    vi.stubEnv("CLAMAV_REQUIRED", "true");

    await expect(
      new ClamAvScanner().assertClean(bytes),
    ).rejects.toMatchObject({
      status: 503,
    });
  });

  it("rejects unavailable required scanner", async () => {
    vi.stubEnv("CLAMAV_REQUIRED", "true");

    const scanner = new ClamAvScanner();

    vi.spyOn(scanner, "scanBuffer")
      .mockResolvedValue({
        status: "unavailable",
        reason: "synthetic failure",
      });

    await expect(
      scanner.assertClean(bytes),
    ).rejects.toMatchObject({
      status: 503,
    });
  });

  it("accepts a clean scanner result", async () => {
    vi.stubEnv("CLAMAV_REQUIRED", "true");

    const scanner = new ClamAvScanner();

    vi.spyOn(scanner, "scanBuffer")
      .mockResolvedValue({
        status: "clean",
      });

    await expect(
      scanner.assertClean(bytes),
    ).resolves.toBeUndefined();
  });

  it("rejects infected files in optional mode", async () => {
    vi.stubEnv("CLAMAV_REQUIRED", "false");

    const scanner = new ClamAvScanner();

    vi.spyOn(scanner, "scanBuffer")
      .mockResolvedValue({
        status: "infected",
        signature: "Synthetic.Test",
      });

    await expect(
      scanner.assertClean(bytes),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it("preserves optional disabled mode", async () => {
    vi.stubEnv("CLAMAV_ENABLED", "false");
    vi.stubEnv("CLAMAV_REQUIRED", "false");

    await expect(
      new ClamAvScanner().assertClean(bytes),
    ).resolves.toBeUndefined();
  });
});

describe("ClamAV protocol response validation", () => {
  async function result(reply: string) {
    vi.stubEnv("CLAMAV_ENABLED", "true");

    const scanner = new ClamAvScanner();

    vi.spyOn(
      scanner as unknown as {
        instream: (bytes: Buffer) => Promise<string>;
      },
      "instream",
    ).mockResolvedValue(reply);

    return scanner.scanBuffer(
      Buffer.from("synthetic test"),
    );
  }

  it("accepts a complete clean response", async () => {
    await expect(
      result("stream: OK\0"),
    ).resolves.toEqual({
      status: "clean",
    });
  });

  it("recognizes infected results", async () => {
    await expect(
      result("stream: Synthetic.Test FOUND\0"),
    ).resolves.toMatchObject({
      status: "infected",
    });
  });

  it.each([
    "OK",
    "stream: OK unexpected",
    "stream: ERROR",
    "",
  ])("rejects unexpected scanner reply: %s", async (reply) => {
    await expect(
      result(reply),
    ).resolves.toMatchObject({
      status: "unavailable",
    });
  });
});
