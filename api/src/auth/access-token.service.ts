import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';

/** Issues short-lived HS256 access tokens with explicit key identifiers. */
@Injectable()
export class AccessTokenService {
  /** Creates the access-token signer from validated runtime configuration. */
  constructor(private readonly config: ConfigService) {}

  /** Signs the minimal access-token claims for a user and refresh family. */
  async issue(
    userId: string,
    activeOrgId: string | null,
    sessionFamilyId: string,
  ): Promise<string> {
    const kid = this.config.getOrThrow<string>('JWT_ACCESS_KEY_ID');
    const key = Buffer.from(
      this.config.getOrThrow<string>('JWT_ACCESS_KEY_BASE64'),
      'base64',
    );
    return new SignJWT({ activeOrgId, sid: sessionFamilyId })
      .setProtectedHeader({ alg: 'HS256', kid, typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(this.config.getOrThrow<string>('JWT_ISSUER'))
      .setAudience(this.config.getOrThrow<string>('JWT_AUDIENCE'))
      .setIssuedAt()
      .setExpirationTime(
        Math.floor(Date.now() / 1000) +
          Math.min(
            this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS'),
            900,
          ),
      )
      .setJti(randomUUID())
      .sign(key);
  }
}
