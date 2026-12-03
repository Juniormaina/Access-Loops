import { IsEnum, IsString, Length } from 'class-validator';
import { ConsentPurpose } from '@prisma/client';
/** User-chosen consent purpose and exact notice version being accepted. */
export class GrantConsentDto {
  @IsEnum(ConsentPurpose) purpose!: ConsentPurpose;
  @IsString() @Length(1, 64) policyVersion!: string;
}
