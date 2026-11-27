import {
  Injectable,
  Logger,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from "@nestjs/common";

import { unlink } from "node:fs/promises";
import path from "node:path";
import { finalize } from "rxjs";

import {
  VIDEO_UPLOAD_TEMP_ROOT,
} from "./video-upload-temp";

@Injectable()
export class VideoUploadCleanupInterceptor
  implements NestInterceptor
{
  private readonly logger = new Logger(
    VideoUploadCleanupInterceptor.name,
  );

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ) {
    const request = context
      .switchToHttp()
      .getRequest<{
        file?: { path?: string };
      }>();

    return next.handle().pipe(
      finalize(() => {
        const filename = request.file?.path;

        if (!filename) return;

        if (
          path.dirname(path.resolve(filename)) !==
            path.resolve(VIDEO_UPLOAD_TEMP_ROOT) ||
          !/^[a-f0-9-]{36}\.upload$/.test(
            path.basename(filename),
          )
        ) {
          return;
        }

        void unlink(filename).catch((error) => {
          if (error?.code !== "ENOENT") {
            this.logger.warn(
              "Temporary upload cleanup failed",
            );
          }
        });
      }),
    );
  }
}
