import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'argon2';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';

/** Uses a separately provisioned, function-only DB login for controlled erasure. */
@Injectable()
export class ErasureService implements OnModuleDestroy {
  private readonly logger = new Logger(ErasureService.name);
  private pool?: Pool;
  constructor(private readonly config: ConfigService) {}

  /** Anonymises PII, replaces credential material and revokes sessions through the restricted SQL function. */
  async eraseUser(userId: string): Promise<void> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) throw new Error('A valid user id is required');
    const pool = this.connection();
    const replacementHash = await hash(randomBytes(48).toString('base64url'), { type: 2 });
    await pool.query('SELECT public.erase_user_controlled($1::uuid, $2::text)', [userId, replacementHash]);
    this.logger.log({ userId }, 'Controlled user erasure completed');
  }

  /** Closes only the dedicated erasure pool; the runtime Prisma pool is independent. */
  async onModuleDestroy(): Promise<void> { await this.pool?.end(); }

  private connection(): Pool {
    if (this.pool) return this.pool;
    const url = this.config.get<string>('ERASURE_DATABASE_URL');
    if (!url) throw new Error('ERASURE_DATABASE_URL is required for controlled erasure');
    const parsed = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !parsed.username.startsWith('accessloop_erasure_runtime')) throw new Error('ERASURE_DATABASE_URL must use the controlled erasure login');
    this.pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10_000, statement_timeout: 10_000 });
    return this.pool;
  }
}
