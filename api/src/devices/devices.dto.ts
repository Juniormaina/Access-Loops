import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Validate,
} from 'class-validator';
import { ConditionGrade } from '@prisma/client';
import { IsIsoAlpha2CountryCodeConstraint } from '../common/validators/country-code.validator.js';

/** Whitelisted fields used to create organisation inventory. */
export class CreateDeviceDto {
  /** Device display name. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name!: string;

  /** Optional public description. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(2_000)
  description?: string | null;

  /** Active mobility-aid category. */
  @IsUUID('4')
  categoryId!: string;

  /** Optional organisation-unique asset tag; generated when omitted. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 64)
  assetTag?: string;

  /** Initial condition at inventory intake. */
  @IsOptional()
  @IsEnum(ConditionGrade)
  conditionGrade?: ConditionGrade;
}

/** Name/description-only device edit; workflow fields are not accepted. */
export class UpdateDeviceDto {
  /** New device name. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name?: string;

  /** Replace or clear the description. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(2_000)
  description?: string | null;
}

/** Public inventory search filters. */
export class DeviceQueryDto {
  /** Bounded keyset result size, additionally capped by service. */
  @IsOptional()
  @IsString()
  @MaxLength(3)
  limit?: string;

  /** Opaque keyset cursor. */
  @IsOptional()
  @IsString()
  @MaxLength(256)
  cursor?: string;

  /** Category UUID filter. */
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;

  /** Verified organisation UUID filter. */
  @IsOptional()
  @IsUUID('4')
  organisationId?: string;

  /** Country filter. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Validate(IsIsoAlpha2CountryCodeConstraint)
  countryCode?: string;

  /** Literal substring search; wildcard characters are escaped by the repository. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Lowest included condition grade. */
  @IsOptional()
  @IsEnum(ConditionGrade)
  minimumConditionGrade?: ConditionGrade;
}

/** Ensures route IDs can also be bound directly in service tests. */
export class DeviceIdDto {
  /** UUID of an inventory item. */
  @IsUUID('4')
  id!: string;
}
