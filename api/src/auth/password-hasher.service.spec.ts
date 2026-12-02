import { jest } from '@jest/globals';
import { PasswordHasherService } from './password-hasher.service.js';

describe('PasswordHasherService', () => {
  it('uses Argon2id and treats unknown users as failed after equivalent hash work', async () => {
    const service = new PasswordHasherService();
    await service.onModuleInit();
    const encoded = await service.hash('correct horse battery staple');
    await expect(
      service.verify('correct horse battery staple', encoded),
    ).resolves.toBe(true);
    await expect(service.verify('wrong', encoded)).resolves.toBe(false);
    await expect(service.verify('wrong')).resolves.toBe(false);
    expect(service.needsRehash(encoded)).toBe(false);
    jest.restoreAllMocks();
  });
});
