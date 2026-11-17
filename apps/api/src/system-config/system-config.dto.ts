import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";

export class UpdateSystemConfigDto {
  @IsString()
  @MaxLength(120)
  key!: string;

  /** Non-secret value. For secrets, use secret + replaceSecret. */
  @IsOptional()
  value?: string | number | boolean | null;

  /**
   * Secret replacement body. Empty / omitted + replaceSecret=false → keep existing.
   * replaceSecret=true with non-empty secret → replace.
   */
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  secret?: string;

  @IsOptional()
  @IsBoolean()
  replaceSecret?: boolean;

  @IsOptional()
  @IsBoolean()
  clearSecret?: boolean;

  @IsOptional()
  @IsBoolean()
  clearValue?: boolean;
}

export class TestSystemConfigDto {
  @IsString()
  @MaxLength(120)
  key!: string;

  /** Destination phone for SMS test (Iranian local 09…). */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  destination?: string;
}

export class SystemConfigAuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

export class UpdateFinanceSettingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  defaultInstructorCommissionBps?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  minWithdrawalToman?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  settlementDays?: number;

  @IsOptional()
  @IsIn(["PLATFORM_ONLY"])
  unassignedOrderRule?: "PLATFORM_ONLY";
}

export class UpdateVideoSecurityDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxConcurrentSessions?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(30)
  playbackTokenTtlSeconds?: number;

  @IsOptional()
  @IsBoolean()
  watermarkEnabled?: boolean;

  @IsOptional()
  @ValidateIf((_, v) => v != null)
  @IsIn(["secure_link", "auth_request"])
  segmentDeliveryMode?: "secure_link" | "auth_request";
}
