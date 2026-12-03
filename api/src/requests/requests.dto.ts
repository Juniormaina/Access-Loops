import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsObject,
  Matches,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ConditionGrade, RequestStatus } from '@prisma/client';

/** Validated beneficiary device request. */
export class CreateRequestDto {
  @IsUUID('4') deviceId!: string;
  @IsDateString()
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  requestedStartsAt!: string;
  @IsDateString()
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  requestedDueAt!: string;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(2000)
  justification?: string;
}
/** Non-clinical decision reason supplied by tenant staff. */
export class DecideRequestDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(3, 500)
  reason!: string;
}
/** Organization request-list filters. */
export class RequestListDto {
  @IsOptional() @IsEnum(RequestStatus) status?: RequestStatus;
  @IsOptional() @IsString() @MaxLength(3) limit?: string;
  @IsOptional() @IsString() @MaxLength(256) cursor?: string;
}
/** Fixed-key inspection checklist; unknown keys are rejected by the global pipe. */
export class InspectionChecklistDto {
  @IsIn(['PASS', 'FAIL', 'NOT_APPLICABLE']) structuralIntegrity!:
    'PASS' | 'FAIL' | 'NOT_APPLICABLE';
  @IsIn(['PASS', 'FAIL', 'NOT_APPLICABLE']) wheelsAndBrakes!:
    'PASS' | 'FAIL' | 'NOT_APPLICABLE';
  @IsIn(['PASS', 'FAIL', 'NOT_APPLICABLE']) cleanliness!:
    'PASS' | 'FAIL' | 'NOT_APPLICABLE';
  @IsIn(['PASS', 'FAIL', 'NOT_APPLICABLE']) accessories!:
    'PASS' | 'FAIL' | 'NOT_APPLICABLE';
}
/** Captures an immutable inspection and its resulting inventory transition. */
export class CreateInspectionDto {
  @IsEnum(ConditionGrade) conditionGrade!: ConditionGrade;
  @IsBoolean() sanitised!: boolean;
  @IsObject()
  @ValidateNested()
  @Type(() => InspectionChecklistDto)
  checklist!: InspectionChecklistDto;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsIn(['RESTOCK', 'REPAIR', 'RETIRE']) outcome!:
    'RESTOCK' | 'REPAIR' | 'RETIRE';
  @IsOptional() @IsUUID('4') loanId?: string;
}
