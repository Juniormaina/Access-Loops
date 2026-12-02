import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import argon2, { type HashOptions } from 'argon2';

const ARGON_OPTIONS: HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
};

/** Memory-bounded Argon2id password hashing and constant-work unknown-user check. */
@Injectable()
export class PasswordHasherService implements OnModuleInit {
  private active = 0;
  private readonly waiting: Array<() => void> = [];
  private dummyHash = '';

  /** Prepares a random dummy hash before accepting authentication traffic. */
  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.withPermit(() =>
      argon2.hash(cryptoRandomPassword(), ARGON_OPTIONS),
    );
  }

  /** Hashes a password with OWASP-minimum Argon2id parameters. */
  hash(password: string): Promise<string> {
    return this.withPermit(() => argon2.hash(password, ARGON_OPTIONS));
  }

  /** Verifies a password, using the same Argon2 work for an unknown user. */
  verify(password: string, encodedHash?: string): Promise<boolean> {
    return this.withPermit(() =>
      argon2
        .verify(encodedHash ?? this.dummyHash, password)
        .then((ok) => (encodedHash ? ok : false)),
    );
  }

  /** Checks whether a stored password hash needs parameter upgrades. */
  needsRehash(encodedHash: string): boolean {
    return argon2.needsRehash(encodedHash, ARGON_OPTIONS);
  }

  private async withPermit<T>(work: () => Promise<T>): Promise<T> {
    if (this.active >= 4) {
      if (this.waiting.length >= 16) {
        throw new ServiceUnavailableException('Authentication is busy.');
      }
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.active += 1;
    }
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active -= 1;
    }
  }
}

function cryptoRandomPassword(): string {
  return randomBytes(48).toString('base64url');
}
