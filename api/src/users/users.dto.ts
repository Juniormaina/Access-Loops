import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsString, Length } from 'class-validator';
import { UserStatus } from '@prisma/client';

/** Self-service profile update; all other fields are rejected by the global pipe. */
export class UpdateMyProfileDto {
  /** New display name. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  fullName!: string;
}

/** Platform-admin account status change. */
export class UpdateUserStatusDto {
  /** ACTIVE to reactivate or SUSPENDED to deny access. */
  @IsEnum(UserStatus)
  status!: UserStatus;
}

/** Explicit affirmative consent to process potentially sensitive request justification. */
export class GrantHealthDataConsentDto {
  @IsIn([true])
  accepted!: true;
}
