import {
  Injectable,
  ServiceUnavailableException,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from "@nestjs/common";

import { finalize } from "rxjs";

@Injectable()
export class VideoUploadCapacityInterceptor
  implements NestInterceptor
{
  private static activeUploads = 0;

  private static readonly maxUploads = 2;

  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ) {
    if (
      VideoUploadCapacityInterceptor.activeUploads >=
      VideoUploadCapacityInterceptor.maxUploads
    ) {
      throw new ServiceUnavailableException(
        "ظرفیت آپلود تکمیل است؛ کمی بعد تلاش کنید.",
      );
    }

    VideoUploadCapacityInterceptor.activeUploads++;

    try {
      return next.handle().pipe(
        finalize(() => {
          VideoUploadCapacityInterceptor.activeUploads--;
        }),
      );
    } catch (error) {
      VideoUploadCapacityInterceptor.activeUploads--;
      throw error;
    }
  }
}
