import {
  IsEmail,
  IsIn,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

/** Required legal/policy acknowledgement accepted during registration. */
/** Validation shape for one accepted notice. */
export class ConsentDto {
  /** Policy type. The service requires both terms and privacy notice. */
  @IsIn(['TERMS_OF_SERVICE', 'PRIVACY_NOTICE'])
  purpose!: 'TERMS_OF_SERVICE' | 'PRIVACY_NOTICE';

  /** Version displayed by the client and checked against server configuration. */
  @IsString()
  @Length(1, 64)
  policyVersion!: string;
}

/** Public registration request; privilege and tenant fields are forbidden. */
export class RegisterDto {
  /** Lowercase normalized email address. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  /** Password limit bounds request/hash work while supporting long passphrases. */
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  /** Public display name. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  fullName!: string;

  /** Both current policy versions are mandatory. */
  @ValidateNested({ each: true })
  @Type(() => ConsentDto)
  consents!: ConsentDto[];
}

/** Login request. Email normalization is identical to registration. */
export class LoginDto {
  /** Lowercase normalized email address. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  /** User password. */
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

/** Email-only password recovery request. */
export class ForgotPasswordDto {
  /** Lowercase normalized email address. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

/** Disabled recovery payload retained for the future flow. */
export class ResetPasswordDto {
  /** Recovery token. */
  @IsString()
  @Length(32, 4096)
  token!: string;

  /** Replacement password. */
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

/** Current and replacement password payload. */
export class ChangePasswordDto {
  /** Current password. */
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  /** Replacement password. */
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}

/** Requested active organisation. */
export class SwitchOrganisationDto {
  /** UUID of a membership owned by the authenticated user. */
  @IsString()
  @IsUUID('4')
  organisationId!: string;
}
