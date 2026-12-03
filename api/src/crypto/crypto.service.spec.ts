import { CryptoService } from './crypto.service.js';
import type { KekReference, KeyProvider } from './key-provider.js';

class MemoryKeyProvider implements KeyProvider {
  readonly keys = new Map<string, Buffer>([
    ['k1', Buffer.alloc(32, 1)],
    ['k2', Buffer.alloc(32, 2)],
  ]);
  activeId = 'k1';
  current(): Promise<KekReference> {
    return Promise.resolve({
      id: this.activeId,
      key: this.keys.get(this.activeId)!,
    });
  }
  byId(id: string): Promise<KekReference> {
    const key = this.keys.get(id);
    if (!key) return Promise.reject(new Error('missing key'));
    return Promise.resolve({ id, key });
  }
}

describe('CryptoService', () => {
  it('round trips and binds ciphertext to its record AAD', async () => {
    const service = new CryptoService(new MemoryKeyProvider());
    const value = await service.encrypt(
      'sensitive text',
      'device_requests',
      'justification',
      'rec-1',
    );
    await expect(
      service.decrypt(value, 'device_requests', 'justification', 'rec-1'),
    ).resolves.toBe('sensitive text');
    await expect(
      service.decrypt(value, 'device_requests', 'justification', 'rec-2'),
    ).rejects.toThrow();
  });

  it('rejects a modified envelope', async () => {
    const service = new CryptoService(new MemoryKeyProvider());
    const value = await service.encrypt('payload', 'table', 'column', 'record');
    const envelope = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Record<string, string>;
    envelope.ciphertext = `${envelope.ciphertext.startsWith('A') ? 'B' : 'A'}${envelope.ciphertext.slice(1)}`;
    await expect(
      service.decrypt(
        Buffer.from(JSON.stringify(envelope)).toString('base64url'),
        'table',
        'column',
        'record',
      ),
    ).rejects.toThrow();
  });

  it('decrypts with a retained old key after writes rotate to a new key', async () => {
    const keys = new MemoryKeyProvider();
    const service = new CryptoService(keys);
    const oldCiphertext = await service.encrypt(
      'before rotation',
      'table',
      'column',
      'record',
    );
    keys.activeId = 'k2';
    expect(
      await service.decrypt(oldCiphertext, 'table', 'column', 'record'),
    ).toBe('before rotation');
    const newCiphertext = await service.encrypt(
      'after rotation',
      'table',
      'column',
      'record',
    );
    const parsed = JSON.parse(
      Buffer.from(newCiphertext, 'base64url').toString('utf8'),
    ) as { keyId: string };
    expect(parsed.keyId).toBe('k2');
  });

  it('rewraps old ciphertext under the current KEK and preserves old-key decryption during rotation', async () => {
    const keys = new MemoryKeyProvider();
    const service = new CryptoService(keys);
    const oldValue = await service.encrypt('stored health text', 'device_requests', 'justification_ciphertext', 'record-1');
    keys.activeId = 'k2';
    const rotated = await service.rewrap(oldValue, 'device_requests', 'justification_ciphertext', 'record-1');
    expect(rotated).not.toBe(oldValue);
    expect(service.keyIdFromCiphertext(rotated)).toBe('k2');
    await expect(service.decrypt(oldValue, 'device_requests', 'justification_ciphertext', 'record-1')).resolves.toBe('stored health text');
    await expect(service.decrypt(rotated, 'device_requests', 'justification_ciphertext', 'record-1')).resolves.toBe('stored health text');
  });
});
