import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

export class AiStudioTaskModelsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  research?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  seo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  planning?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  article?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  course?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  review?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  qa?: string;
}

export class UpdateAiStudioSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  defaultModel?: string | null;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => AiStudioTaskModelsDto)
  taskModels?: AiStudioTaskModelsDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  dailyBudgetUsd?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  monthlyBudgetUsd?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1_000_000)
  perJobBudgetUsd?: number | null;
}

export class RunResearchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @IsUrl({ protocols: ["https"], require_protocol: true }, { each: true })
  urls!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;
}

export class SuggestKeywordsDto {
  @IsString()
  @MaxLength(200)
  topic!: string;
}

export class TopicDto {
  @IsString()
  @MaxLength(200)
  topic!: string;
}

export class BriefDecisionDto {
  @IsIn(["APPROVED", "REJECTED"])
  decision!: "APPROVED" | "REJECTED";

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class PublishArticleDto {
  @IsString()
  @MaxLength(64)
  contentVersionHash!: string;
}

export class ReviewRejectDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class PlannerWeekDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  weekStart?: string;
}

export class PlannerStatusDto {
  @IsString()
  @MaxLength(40)
  status!: string;
}

export class UpsertCompetitorDto {
  @IsString()
  @MaxLength(120)
  domain!: string;

  @IsString()
  @MaxLength(120)
  displayName!: string;

  @IsUrl({ protocols: ["https"], require_protocol: true })
  homepageUrl!: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10_000)
  priority?: number;
}

export class CompetitorEnabledDto {
  @IsBoolean()
  enabled!: boolean;
}

export class CompetitorScanDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  competitorIds?: string[];
}

export class OpportunityDecideDto {
  @IsIn(["APPROVED", "REJECTED", "POSTPONED", "OPEN"])
  status!: "APPROVED" | "REJECTED" | "POSTPONED" | "OPEN";
}

export class GscSyncDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  siteUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  startDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  endDate?: string;
}


export class KeywordInputDto {
  @IsString()
  @MaxLength(200)
  text!: string;

  @IsIn([
    "GOOGLE_SEARCH_CONSOLE",
    "GOOGLE_ADS",
    "SERP_PROVIDER",
    "COMPETITOR_OBSERVED",
    "AI_SUGGESTED",
    "SITE_OBSERVED",
    "MANUAL",
  ])
  source!:
    | "GOOGLE_SEARCH_CONSOLE"
    | "GOOGLE_ADS"
    | "SERP_PROVIDER"
    | "COMPETITOR_OBSERVED"
    | "AI_SUGGESTED"
    | "SITE_OBSERVED"
    | "MANUAL";

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  confidence?: number;
}

export class IngestKeywordsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => KeywordInputDto)
  keywords!: KeywordInputDto[];
}

export class StrategyDecideDto {
  @IsIn(["APPROVED", "REJECTED"])
  decision!: "APPROVED" | "REJECTED";

  @IsString()
  @MaxLength(64)
  contentVersionHash!: string;
}

export class WeekStartDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  weekStart?: string;
}

export class TechnicalAuditDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  baseUrl?: string;
}

export class AssistantHistoryItemDto {
  @IsIn(["user", "assistant"])
  role!: "user" | "assistant";

  @IsString()
  @MaxLength(2000)
  content!: string;
}

export class AssistantTurnDto {
  @IsString()
  @MaxLength(240)
  route!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  pageExcerpt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  headings?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => AssistantHistoryItemDto)
  history?: AssistantHistoryItemDto[];
}

export class AssistantActDto {
  @IsIn(["publish_ready_article"])
  action!: "publish_ready_article";

  @IsString()
  @MaxLength(80)
  jobId!: string;

  @IsString()
  @MaxLength(128)
  contentVersionHash!: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  route?: string;
}
