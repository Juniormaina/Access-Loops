import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { KekReference, KeyProvider } from './key-provider.js';

/** Development/test key provider; production should use KMS or Vault adapters. */
@Injectable()
export class EnvKeyProvider implements KeyProvider, OnModuleInit {
  /** Reads key material from already-validated process configuration. */
  constructor(private readonly config: ConfigService) {}
  /** Rejects unsupported production KMS/Vault selection before accepting traffic. */
  onModuleInit(): void {
    if (this.config.getOrThrow<string>('CRYPTO_KEY_PROVIDER') !== 'env') {
      throw new Error(
        'KMS/Vault key provider is configured but no adapter is installed',
      );
    }
  }
  /** Returns the configured active key. */
  current(): Promise<KekReference> {
    if (this.config.getOrThrow<string>('CRYPTO_KEY_PROVIDER') !== 'env') {
      throw new Error(
        'The configured KMS/Vault provider has no adapter installed',
      );
    }
    return Promise.resolve({
      id: this.config.getOrThrow<string>('CRYPTO_KEK_ID'),
      key: Buffer.from(
        this.config.getOrThrow<string>('CRYPTO_KEK_BASE64'),
        'base64',
      ),
    });
  }
  /** Resolves the configured key id; env provider supports one key only. */
  async byId(id: string): Promise<KekReference> {
    const active = await this.current();
    if (active.id === id) return active;
    const previousId = this.config.get<string>('CRYPTO_KEK_PREVIOUS_ID');
    if (previousId === id) return { id, key: Buffer.from(this.config.getOrThrow<string>('CRYPTO_KEK_PREVIOUS_BASE64'), 'base64') };
    throw new Error('Encryption key is unavailable');
  }
}
