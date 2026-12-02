import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

/** Catalog facts checked before accepting requests on a database connection. */
export interface DatabaseRoleSafety {
  readonly rolsuper: boolean;
  readonly rolbypassrls: boolean;
  readonly owns_tables: boolean;
}

/** Throws unless the current PostgreSQL login is a restricted, non-owner app role. */
export function assertSafeDatabaseRole(
  role: DatabaseRoleSafety | undefined,
): void {
  if (!role || role.rolsuper || role.rolbypassrls || role.owns_tables) {
    throw new Error(
      'DATABASE_URL role must be non-owner, NOSUPERUSER, and NOBYPASSRLS',
    );
  }
}

/** One process-wide pooled Prisma client. Never log connection URLs. */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  /** Creates the client from DATABASE_URL, which should contain bounded pool settings. */
  constructor(private readonly config: ConfigService) {
    super({ log: [] });
  }

  /** Connects and rejects roles for which PostgreSQL RLS would be ineffective. */
  async onModuleInit(): Promise<void> {
    await this.$connect();
    if (this.config.get<boolean>('ALLOW_UNSAFE_DB_ROLE_FOR_TESTS') === true)
      return;
    const rows = await this.$queryRaw<
      Array<{
        rolsuper: boolean;
        rolbypassrls: boolean;
        owns_tables: boolean;
      }>
    >`
      SELECT r.rolsuper, r.rolbypassrls,
        EXISTS (
          SELECT 1 FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
            AND c.relowner = r.oid
        ) AS owns_tables
      FROM pg_roles r WHERE r.rolname = current_user
    `;
    const role = rows[0];
    try {
      assertSafeDatabaseRole(role);
    } catch (error) {
      await this.$disconnect();
      throw error;
    }
  }

  /** Closes the pooled connection during Nest shutdown. */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
