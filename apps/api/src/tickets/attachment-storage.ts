import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  mkdir,
  readFile,
  writeFile,
  lstat,
  realpath,
} from "node:fs/promises";
import path from "node:path";

/**
 * Private local attachment store for tickets.
 *
 * Security rules:
 * - Bytes never served from a public static path
 * - Keys are opaque (`tickets/{id}/{uuid}.ext`) — reject `..` / absolute paths
 * - Root directory is outside web public assets (TICKET_ATTACHMENT_ROOT)
 * - Download only through authenticated Nest endpoints
 *
 * MinIO/S3 can replace this adapter later using the same key contract.
 */
@Injectable()
export class TicketAttachmentStorage {
  private readonly logger = new Logger(TicketAttachmentStorage.name);

  private root(): string {
    return (
      process.env.TICKET_ATTACHMENT_ROOT?.trim() ||
      path.join(process.cwd(), ".data", "ticket-attachments")
    );
  }

  private async resolveSafe(
    storageKey: string,
  ): Promise<string> {
    if (
      typeof storageKey !== "string" ||
      !storageKey ||
      storageKey.length > 1024 ||
      storageKey.includes("..") ||
      storageKey.startsWith("/") ||
      storageKey.includes("\\") ||
      // eslint-disable-next-line no-control-regex -- reject ASCII control characters at this boundary
      /[\x00-\x1f\x7f]/.test(storageKey) ||
      !storageKey.startsWith("tickets/") ||
      storageKey.split("/").some(
        (part) => !part || part === "." || part.length > 255,
      )
    ) {
      throw new NotFoundException("پیوست یافت نشد.");
    }

    const root = path.resolve(this.root());

    await mkdir(root, { recursive: true });

    const realRoot = await realpath(root);

    const full = path.resolve(
      realRoot,
      storageKey,
    );

    if (!full.startsWith(realRoot + path.sep)) {
      throw new NotFoundException("پیوست یافت نشد.");
    }

    let current = full;

    while (current.startsWith(realRoot + path.sep)) {
      try {
        const info = await lstat(current);

        if (info.isSymbolicLink()) {
          throw new NotFoundException("پیوست یافت نشد.");
        }
      } catch (error) {
        if (
          (error as NodeJS.ErrnoException)?.code !== "ENOENT"
        ) {
          throw error;
        }
      }

      current = path.dirname(current);
    }

    return full;
  }

  async put(storageKey: string, bytes: Buffer): Promise<void> {
    const full = await this.resolveSafe(storageKey);
    await mkdir(path.dirname(full), { recursive: true });
    const verified = await this.resolveSafe(storageKey);

    await writeFile(verified, bytes, {
      flag: "wx",
      mode: 0o600,
    });
    this.logger.debug(`stored attachment ${storageKey} (${bytes.length} B)`);
  }

  async get(storageKey: string): Promise<Buffer> {
    const full = await this.resolveSafe(storageKey);
    try {
      return await readFile(full);
    } catch {
      throw new NotFoundException("پیوست یافت نشد.");
    }
  }
}
