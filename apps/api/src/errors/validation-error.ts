import { BadRequestException } from "@nestjs/common";
import type { ValidationError } from "class-validator";
export function validationException(errors: ValidationError[]) {
  return new BadRequestException({ code: "VALIDATION_FAILED", message: "اطلاعات واردشده معتبر نیست.", fieldErrors: errors.slice(0,30).filter(error=>/^[a-zA-Z0-9_]{1,80}$/.test(error.property)).map(error=>({ field: error.property, message: "مقدار این فیلد معتبر نیست." })) });
}
