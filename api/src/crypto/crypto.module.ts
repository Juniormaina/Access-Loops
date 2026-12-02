import { Global, Module } from '@nestjs/common';
import { EnvKeyProvider } from './env-key.provider.js';
import { CryptoService } from './crypto.service.js';
import { KEY_PROVIDER } from './key-provider.js';

/** Registers field-level encryption and the development key provider. */
@Global()
@Module({
  providers: [
    CryptoService,
    EnvKeyProvider,
    { provide: KEY_PROVIDER, useExisting: EnvKeyProvider },
  ],
  exports: [CryptoService],
})
export class CryptoModule {}
