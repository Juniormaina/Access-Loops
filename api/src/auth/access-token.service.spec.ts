import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import { jwtVerify } from 'jose';
import { AccessTokenService } from './access-token.service.js';

describe('AccessTokenService', () => {
  it('issues HS256 tokens with only the documented application claims', async () => {
    const values: Record<string, string | number> = {
      JWT_ACCESS_KEY_ID: 'current',
      JWT_ACCESS_KEY_BASE64: Buffer.alloc(32, 7).toString('base64'),
      JWT_ISSUER: 'https://api.test',
      JWT_AUDIENCE: 'accessloop-api',
      JWT_ACCESS_TTL_SECONDS: 900,
    };
    const config = {
      getOrThrow: (key: string) => values[key],
    } as unknown as ConfigService;
    const service = new AccessTokenService(config);
    const token = await service.issue(
      '00000000-0000-4000-8000-000000000001',
      null,
      '00000000-0000-4000-8000-000000000002',
    );
    const { payload, protectedHeader } = await jwtVerify(
      token,
      Buffer.alloc(32, 7),
      {
        algorithms: ['HS256'],
        issuer: 'https://api.test',
        audience: 'accessloop-api',
      },
    );
    expect(protectedHeader).toMatchObject({
      alg: 'HS256',
      kid: 'current',
      typ: 'JWT',
    });
    expect(payload).toMatchObject({
      sub: '00000000-0000-4000-8000-000000000001',
      activeOrgId: null,
      sid: '00000000-0000-4000-8000-000000000002',
    });
    expect(Object.keys(payload).sort()).toEqual(
      ['activeOrgId', 'aud', 'exp', 'iat', 'iss', 'jti', 'sid', 'sub'].sort(),
    );
    jest.restoreAllMocks();
  });
});
