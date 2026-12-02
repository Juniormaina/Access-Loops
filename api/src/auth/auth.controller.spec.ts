import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { IS_PUBLIC_KEY } from './auth.metadata.js';

function routeHandler(name: string): object {
  const handler: unknown = Object.getOwnPropertyDescriptor(
    AuthController.prototype,
    name,
  )?.value;
  if (typeof handler !== 'function') throw new Error(`Missing handler ${name}`);
  return handler;
}

describe('AuthController CSRF checks', () => {
  it('marks only the intended routes public; all other auth routes require JwtAuthGuard', () => {
    const publicRoutes = [
      'register',
      'login',
      'refresh',
      'logout',
      'forgotPassword',
      'resetPassword',
    ];
    const guardedRoutes = [
      'logoutAll',
      'changePassword',
      'switchOrganisation',
      'me',
    ];
    for (const name of publicRoutes) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, routeHandler(name))).toBe(true);
    }
    for (const name of guardedRoutes) {
      expect(
        Reflect.getMetadata(IS_PUBLIC_KEY, routeHandler(name)),
      ).toBeUndefined();
    }
  });

  it.each([
    ['missing origin', undefined, '1'],
    ['untrusted origin', 'https://attacker.test', '1'],
    ['missing custom header', 'https://app.example.test', undefined],
  ])('rejects refresh for %s', async (_case, origin, csrf) => {
    const auth = {
      cookieName: () => 'accessloop_refresh',
    } as unknown as AuthService;
    const refreshMock = jest.fn();
    Object.assign(auth, { refresh: refreshMock });
    const config = {
      getOrThrow: () => ['https://app.example.test'],
    } as unknown as ConfigService;
    const controller = new AuthController(auth, config);
    const request = {
      headers: {
        cookie: 'accessloop_refresh=user.family.secret',
        ...(origin ? { origin } : {}),
        ...(csrf ? { 'x-accessloop-csrf': csrf } : {}),
      },
    } as never;
    await expect(
      controller.refresh(request, { cookie: jest.fn() } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('accepts only the trusted Origin and required non-simple header', async () => {
    const refreshMock = jest.fn().mockResolvedValue({
      accessToken: 'signed',
      tokenType: 'Bearer',
      expiresIn: 900,
      mfaRequired: false,
      refreshToken: 'new-refresh',
    });
    const auth = {
      cookieName: () => 'accessloop_refresh',
    } as unknown as AuthService;
    Object.assign(auth, { refresh: refreshMock });
    const config = {
      getOrThrow: () => ['https://app.example.test'],
    } as unknown as ConfigService;
    const controller = new AuthController(auth, config);
    const request = {
      headers: {
        cookie: 'accessloop_refresh=old-refresh',
        origin: 'https://app.example.test',
        'x-accessloop-csrf': '1',
      },
    } as never;
    const cookie = jest.fn();
    const result = await controller.refresh(request, { cookie } as never);
    expect(refreshMock).toHaveBeenCalledWith('old-refresh', undefined);
    expect(cookie).toHaveBeenCalledWith(
      'accessloop_refresh',
      'new-refresh',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
      }),
    );
    expect(result).not.toHaveProperty('refreshToken');
  });
});
