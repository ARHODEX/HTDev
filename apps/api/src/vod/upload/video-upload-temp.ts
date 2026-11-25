import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  lstatSync,
  chmodSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { diskStorage } from "multer";

export const VIDEO_UPLOAD_TEMP_ROOT =
  path.join(
    tmpdir(),
    `dxcode-video-upload-${process.getuid?.() ?? "app"}`,
  );

export function videoUploadDiskStorage() {
  return diskStorage({
    destination: (_req, _file, callback) => {
      try {
        mkdirSync(VIDEO_UPLOAD_TEMP_ROOT, {
          recursive: true,
          mode: 0o700,
        });

        const stat = lstatSync(
          VIDEO_UPLOAD_TEMP_ROOT,
        );

        if (
          !stat.isDirectory() ||
          stat.isSymbolicLink() ||
          (
            process.getuid &&
            stat.uid !== process.getuid()
          )
        ) {
          throw new Error(
            "INVALID_UPLOAD_TEMP_ROOT",
          );
        }

        chmodSync(
          VIDEO_UPLOAD_TEMP_ROOT,
          0o700,
        );

        callback(
          null,
          VIDEO_UPLOAD_TEMP_ROOT,
        );
      } catch (error) {
        callback(
          error instanceof Error
            ? error
            : new Error("UPLOAD_TEMP_ERROR"),
          "",
        );
      }
    },

    filename: (_req, _file, callback) => {
      callback(
        null,
        `${randomUUID()}.upload`,
      );
    },
  });
}
