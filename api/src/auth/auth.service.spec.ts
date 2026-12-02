import { UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { PasswordHasherService } from './password-hasher.service.js';
import { AccessTokenService } from './access-token.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('AuthService', () => {
  it('commits unknown-user audit work and performs dummy verification before generic 401', async () => {
    let committed = false;
    const tx = {
      $queryRaw: jest.fn(() => Promise.resolve([{ id: null }])),
    };
    const contexts = {
      run: async (
        ctx: unknown,
        callback: (transaction: unknown) => Promise<unknown>,
      ) => {
        committed = false;
        const result = await callback(tx);
        committed = true;
        return result;
      },
    } as unknown as DbContextService;
    const verifyMock = jest.fn(() => Promise.resolve(false));
    const passwords = {
      verify: verifyMock,
    } as unknown as PasswordHasherService;
    const recordMock = jest.fn(() => {
      expect(committed).toBe(false);
      return Promise.resolve();
    });
    const audit = { record: recordMock } as unknown as AuditService;
    const service = new AuthService(
      contexts,
      passwords,
      {} as AccessTokenService,
      audit,
      {} as ConfigService,
    );
    let error: unknown;
    try {
      await service.login({ email: 'missing@example.test', password: 'wrong' });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).message).toContain(
      'Invalid email or password',
    );
    expect(verifyMock).toHaveBeenCalledWith('wrong');
    expect(recordMock).toHaveBeenCalledTimes(1);
    expect(committed).toBe(true);
  });
});
