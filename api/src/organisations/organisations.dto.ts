import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Validate,
} from 'class-validator';
import { OrganisationType, OrganisationVerificationStatus, OrgRole } from '@prisma/client';
import { IsIsoAlpha2CountryCodeConstraint } from '../common/validators/country-code.validator.js';

/** Whitelisted organisation onboarding fields. */
export class CreateOrganisationDto {
  /** Public organisation name. */
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 200)
  name!: string;

  /** Organisation category from the database enum. */
  @IsEnum(OrganisationType)
  type!: OrganisationType;

  /** Assigned ISO 3166-1 alpha-2 code. */
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @Validate(IsIsoAlpha2CountryCodeConstraint)
  countryCode!: string;

  /** Optional non-sensitive registration identifier. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(64)
  registrationNumber?: string;
}

/** Allow-listed organisation profile updates. */
export class UpdateOrganisationDto {
  /** New organisation name. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 200)
  name?: string;

  /** New organisation category. */
  @IsOptional()
  @IsEnum(OrganisationType)
  type?: OrganisationType;

  /** New assigned country code. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @Validate(IsIsoAlpha2CountryCodeConstraint)
  countryCode?: string;

  /** Replace or clear the registration number. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(64)
  registrationNumber?: string | null;
}

/** Platform verification decision with non-clinical reason code. */
export class VerifyOrganisationDto {
  /** New platform verification status. */
  @IsIn(['VERIFIED', 'REJECTED', 'SUSPENDED'] satisfies OrganisationVerificationStatus[])
  status!: Extract<OrganisationVerificationStatus, 'VERIFIED' | 'REJECTED' | 'SUSPENDED'>;

  /** Enumerated operational reason; no free text or health data. */
  @IsIn(['DOCUMENTS_CONFIRMED', 'DOCUMENTS_INCOMPLETE', 'REGISTRATION_MISMATCH', 'POLICY_REVIEW'])
  reasonCode!: string;
}

/** Membership role change. */
export class UpdateMemberRoleDto {
  /** Target member role. */
  @IsEnum(OrgRole)
  role!: OrgRole;
}

/** Invitation address and requested role. */
export class CreateInvitationDto {
  /** Normalized address; persisted only as a SHA-256 digest. */
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsString()
  @IsEmail()
  @Length(3, 254)
  email!: string;

  /** Role to grant when the invitee accepts. */
  @IsEnum(OrgRole)
  role!: OrgRole;
}

/** One-time invitation token supplied by an authenticated invitee. */
export class AcceptInvitationDto {
  /** `organisation UUID`.`256-bit random secret`; hash lookup happens in that org context. */
  @IsString()
  @MaxLength(128)
  token!: string;
}
