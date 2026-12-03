import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { KEY_PROVIDER, type KeyProvider } from './key-provider.js';

/** Version 1 envelope stored in sensitive ciphertext columns. */
export interface EncryptedEnvelope {
  readonly v: 1;
  readonly keyId: string;
  readonly iv: string;
  readonly wrappedDek: string;
  readonly wrapIv: string;
  readonly ciphertext: string;
  readonly tag: string;
  readonly wrapTag: string;
}

/** Field-level AES-256-GCM envelope encryption with record-bound AAD. */
@Injectable()
export class CryptoService {
  /** Uses an injected KEK provider; plaintext key material is never logged. */
  constructor(
    @Inject(KEY_PROVIDER) private readonly keyProvider: KeyProvider,
  ) {}

  /** Encrypts UTF-8 data with a fresh DEK and AAD binding the location. */
  async encrypt(
    plaintext: string,
    table: string,
    column: string,
    recordId: string,
  ): Promise<string> {
    const key = await this.keyProvider.current();
    this.assertKey(key.key);
    const dek = randomBytes(32);
    const iv = randomBytes(12);
    const wrapIv = randomBytes(12);
    const aad = this.aad(table, column, recordId);
    const cipher = createCipheriv('aes-256-gcm', dek, iv);
    cipher.setAAD(aad);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const wrap = createCipheriv('aes-256-gcm', key.key, wrapIv);
    wrap.setAAD(aad);
    const wrappedDek = Buffer.concat([wrap.update(dek), wrap.final()]);
    const envelope: EncryptedEnvelope = {
      v: 1,
      keyId: key.id,
      iv: iv.toString('base64url'),
      wrappedDek: wrappedDek.toString('base64url'),
      wrapIv: wrapIv.toString('base64url'),
      ciphertext: ciphertext.toString('base64url'),
      tag: cipher.getAuthTag().toString('base64url'),
      wrapTag: wrap.getAuthTag().toString('base64url'),
    };
    return Buffer.from(JSON.stringify(envelope), 'utf8').toString('base64url');
  }

  /** Decrypts an envelope; wrong AAD, tampering or unavailable keys fail closed. */
  async decrypt(
    encoded: string,
    table: string,
    column: string,
    recordId: string,
  ): Promise<string> {
    const envelope = this.parseEnvelope(encoded);
    const key = await this.keyProvider.byId(envelope.keyId);
    this.assertKey(key.key);
    const aad = this.aad(table, column, recordId);
    const unwrap = createDecipheriv(
      'aes-256-gcm',
      key.key,
      this.decode(envelope.wrapIv),
    );
    unwrap.setAAD(aad);
    unwrap.setAuthTag(this.decode(envelope.wrapTag));
    const dek = Buffer.concat([
      unwrap.update(this.decode(envelope.wrappedDek)),
      unwrap.final(),
    ]);
    if (dek.length !== 32) throw new Error('Invalid encrypted envelope');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      dek,
      this.decode(envelope.iv),
    );
    decipher.setAAD(aad);
    decipher.setAuthTag(this.decode(envelope.tag));
    return Buffer.concat([
      decipher.update(this.decode(envelope.ciphertext)),
      decipher.final(),
    ]).toString('utf8');
  }

  /** Rewraps a stored envelope under the current key without exposing plaintext to logs. */
  async rewrap(encoded: string, table: string, column: string, recordId: string): Promise<string> {
    const envelope = this.parseEnvelope(encoded);
    const current = await this.keyProvider.current();
    if (current.id === envelope.keyId) return encoded;
    const plaintext = await this.decrypt(encoded, table, column, recordId);
    return this.encrypt(plaintext, table, column, recordId);
  }

  /** Hashes refresh tokens and other opaque secrets for storage. */
  sha256Hex(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }
  /** Reads the non-secret key identifier stored in a validated ciphertext envelope. */
  keyIdFromCiphertext(encoded: string): string {
    return this.parseEnvelope(encoded).keyId;
  }
  /** Returns cryptographically secure random bytes. */
  randomBytes(size: number): Buffer {
    if (!Number.isInteger(size) || size < 1 || size > 4096)
      throw new Error('Invalid random byte length');
    return randomBytes(size);
  }

  private aad(table: string, column: string, recordId: string): Buffer {
    if (
      ![table, column, recordId].every((part) =>
        /^[A-Za-z0-9_-]{1,128}$/.test(part),
      )
    )
      throw new Error('Invalid encryption context');
    return Buffer.from(`accessloop:v1:${table}:${column}:${recordId}`, 'utf8');
  }
  private assertKey(key: Buffer): void {
    if (key.length !== 32) throw new Error('KEK must be 32 bytes');
  }
  private decode(value: string): Buffer {
    const decoded = Buffer.from(value, 'base64url');
    if (decoded.toString('base64url') !== value)
      throw new Error('Invalid encrypted envelope');
    return decoded;
  }
  private parseEnvelope(encoded: string): EncryptedEnvelope {
    let value: unknown;
    try {
      value = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    } catch {
      throw new Error('Invalid encrypted envelope');
    }
    if (typeof value !== 'object' || value === null)
      throw new Error('Invalid encrypted envelope');
    const obj = value as Record<string, unknown>;
    const fields = [
      'keyId',
      'iv',
      'wrappedDek',
      'wrapIv',
      'ciphertext',
      'tag',
      'wrapTag',
    ];
    if (
      obj.v !== 1 ||
      fields.some((field) => typeof obj[field] !== 'string') ||
      Object.keys(obj).length !== 8
    )
      throw new Error('Invalid encrypted envelope');
    return obj as unknown as EncryptedEnvelope;
  }
}
