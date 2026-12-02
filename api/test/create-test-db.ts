import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';

const TEST_APP_PASSWORD = 'accessloop_test_only';

/** Resources returned by the disposable PostgreSQL test database helper. */
export interface TestDatabase {
  readonly container: StartedPostgreSqlContainer;
  readonly appDatabaseUrl: string;
  /** Stops the admin connection and disposable container. */
  close(): Promise<void>;
}

/**
 * Starts PostgreSQL 16, provisions a restricted app role, and applies every real SQL migration.
 * Migration files are trusted test inputs and are executed as files, never assembled from user data.
 * This intentionally fails while the Step 1 migration directory is absent.
 */
export async function createTestDb(): Promise<TestDatabase> {
  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const migrationsDirectory = join(projectRoot, 'prisma', 'migrations');
  let directories: string[];
  try {
    directories = (await readdir(migrationsDirectory, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch {
    throw new Error(
      'SQL migrations are required before createTestDb() can run',
    );
  }
  const migrationFiles: string[] = [];
  for (const directory of directories) {
    const migrationFile = join(migrationsDirectory, directory, 'migration.sql');
    try {
      await readFile(migrationFile, 'utf8');
      migrationFiles.push(migrationFile);
    } catch {
      // Non-migration folders are ignored; ordered migration folders must include migration.sql.
    }
  }
  if (migrationFiles.length === 0)
    throw new Error(
      'SQL migrations are required before createTestDb() can run',
    );

  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('accessloop_test')
    .withUsername('postgres')
    .withPassword('postgres_test_owner_only')
    .start();
  const admin = new Client({ connectionString: container.getConnectionUri() });
  try {
    await admin.connect();
    await admin.query(
      `CREATE ROLE accessloop_app LOGIN PASSWORD '${TEST_APP_PASSWORD}' NOSUPERUSER NOBYPASSRLS`,
    );
    for (const migrationFile of migrationFiles) {
      const sql = await readFile(migrationFile, 'utf8');
      await admin.query(sql);
    }
    const appUrl = new URL(container.getConnectionUri());
    appUrl.username = 'accessloop_app';
    appUrl.password = TEST_APP_PASSWORD;
    return {
      container,
      appDatabaseUrl: appUrl.toString(),
      close: async () => {
        await admin.end();
        await container.stop();
      },
    };
  } catch (error) {
    await admin.end().catch(() => undefined);
    await container.stop();
    throw error;
  }
}
