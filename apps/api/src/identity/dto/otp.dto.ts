import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class OtpRequestDto {
  @IsString({ message: "شماره موبایل باید متن باشد." })
  @MinLength(10, { message: "شماره موبایل معتبر نیست." })
  @MaxLength(32, { message: "شماره موبایل بیش از حد بلند است." })
  phone!: string;
}

export class OtpStatusDto extends OtpRequestDto {
  @IsString({ message: "شناسه درخواست معتبر نیست." })
  @MinLength(1, { message: "شناسه درخواست معتبر نیست." })
  @MaxLength(64, { message: "شناسه درخواست معتبر نیست." })
  challengeId!: string;

}

export class OtpVerifyDto extends OtpStatusDto {
  @IsString({ message: "کد تأیید باید ۶ رقم باشد." })
  @Matches(/^[0-9۰-۹٠-٩]{6}$/, { message: "کد تأیید باید ۶ رقم باشد." })
  code!: string;

  @IsOptional()
  @IsString({ message: "نام کاربری باید متن باشد." })
  @Matches(/^[a-zA-Z][a-zA-Z0-9_-]{2,31}$/, {
    message:
      "نام کاربری باید با حرف لاتین شروع شود و فقط حرف، عدد، _ و - داشته باشد.",
  })
  username?: string;

  @IsOptional()
  @IsString({ message: "ایمیل باید متن باشد." })
  @MinLength(5, { message: "ایمیل معتبر نیست." })
  @MaxLength(254, { message: "ایمیل بیش از حد بلند است." })
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, {
    message: "ایمیل معتبر نیست.",
  })
  email?: string;
}
