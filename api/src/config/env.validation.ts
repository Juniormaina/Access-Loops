/** Environment configuration validated before Nest creates providers. */
export interface AppConfig {
  readonly NODE_ENV: 'development' | 'test' | 'production';
  readonly PORT: number;
  readonly DATABASE_URL: string;
  readonly REDIS_URL: string;
  readonly CORS_ORIGINS: readonly string[];
  readonly TRUST_PROXY_HOPS: number;
  readonly BODY_LIMIT: number;
  readonly REQUEST_TIMEOUT_MS: number;
  readonly LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  readonly JWT_ISSUER: string;
  readonly JWT_AUDIENCE: string;
  readonly JWT_ACCESS_KEY_BASE64: string;
  readonly JWT_ACCESS_KEY_ID: string;
  readonly JWT_ACCESS_PREVIOUS_KEY_BASE64?: string;
  readonly JWT_ACCESS_PREVIOUS_KEY_ID?: string;
  readonly JWT_REFRESH_KEY_BASE64: string;
  readonly JWT_ACCESS_TTL_SECONDS: number;
  readonly JWT_REFRESH_TTL_SECONDS: number;
  readonly CRYPTO_KEY_PROVIDER: 'env' | 'kms' | 'vault';
  readonly CRYPTO_KEK_ID: string;
  readonly CRYPTO_KEK_BASE64: string;
  readonly CRYPTO_KEK_PREVIOUS_ID?: string;
  readonly CRYPTO_KEK_PREVIOUS_BASE64?: string;
  readonly THROTTLE_TTL_MS: number;
  readonly THROTTLE_LIMIT: number;
  readonly ALLOW_UNSAFE_DB_ROLE_FOR_TESTS: boolean;
  readonly TERMS_POLICY_VERSION: string;
  readonly PRIVACY_POLICY_VERSION: string;
  readonly PASSWORD_RESET_ENABLED: boolean;
  readonly REQUEST_MIN_DURATION_MINUTES: number;
  readonly REQUEST_MAX_DURATION_DAYS: number;
  readonly REQUEST_MIN_LEAD_MINUTES: number;
  readonly REQUEST_START_PAST_TOLERANCE_SECONDS: number;
  readonly REQUEST_OPEN_CAP_PER_USER: number;
  readonly REQUEST_APPROVAL_MINIMUM_CONDITION:
    'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'UNSAFE';
  readonly HEALTH_DATA_POLICY_VERSION: string;
  readonly NOTIFICATION_QUEUE_MAX_DEPTH: number;
  readonly RETENTION_JUSTIFICATION_DAYS: number;
  readonly CHAIN_HEAD_HMAC_KEY_BASE64: string;
  readonly CHAIN_HEAD_SINK: 'file' | 's3';
  readonly CHAIN_HEAD_FILE: string;
}

const levels = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace']);

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function integer(
  env: NodeJS.ProcessEnv,
  key: string,
  min: number,
  max: number,
): number {
  const raw = required(env, key);
  if (!/^[0-9]+$/.test(raw)) throw new Error(`${key} must be an integer`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${key} is outside its allowed range`);
  }
  return value;
}

/** Validates and normalizes all runtime configuration without logging values. */
export function validateEnvironment(env: NodeJS.ProcessEnv): AppConfig {
  const nodeEnv = required(env, 'NODE_ENV');
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }
  const dbUrl = required(env, 'DATABASE_URL');
  const redisUrl = required(env, 'REDIS_URL');
  for (const [key, raw, protocols] of [
    ['DATABASE_URL', dbUrl, ['postgres:', 'postgresql:']],
    ['REDIS_URL', redisUrl, ['redis:', 'rediss:']],
  ] as const) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error(`${key} must be a valid URL`);
    }
    if (!protocols.includes(parsed.protocol as never))
      throw new Error(`${key} has an invalid protocol`);
  }
  if (nodeEnv === 'production') {
    const redis = new URL(redisUrl);
    if (!redis.password || (redis.protocol !== 'rediss:' && !redis.hostname.endsWith('.railway.internal'))) throw new Error('Production REDIS_URL must use authentication, and TLS unless it is on the private network');
  }
  const origins = required(env, 'CORS_ORIGINS')
    .split(',')
    .map((part) => part.trim());
  if (
    origins.length === 0 ||
    origins.some((origin) => {
      try {
        const url = new URL(origin);
        return (
          url.origin !== origin || !['http:', 'https:'].includes(url.protocol)
        );
      } catch {
        return true;
      }
    })
  )
    throw new Error(
      'CORS_ORIGINS must be a comma-separated list of exact origins',
    );

  const level = required(env, 'LOG_LEVEL');
  if (!levels.has(level)) throw new Error('LOG_LEVEL is invalid');
  const provider = required(env, 'CRYPTO_KEY_PROVIDER');
  if (!['env', 'kms', 'vault'].includes(provider))
    throw new Error('CRYPTO_KEY_PROVIDER is invalid');
  const keyMaterial = required(env, 'CRYPTO_KEK_BASE64');
  const decoded = Buffer.from(keyMaterial, 'base64');
  if (decoded.length !== 32 || decoded.toString('base64') !== keyMaterial) {
    throw new Error('CRYPTO_KEK_BASE64 must encode exactly 32 bytes');
  }
  const previousKekId = env.CRYPTO_KEK_PREVIOUS_ID?.trim();
  const previousKek = env.CRYPTO_KEK_PREVIOUS_BASE64?.trim();
  if (Boolean(previousKekId) !== Boolean(previousKek)) throw new Error('CRYPTO_KEK_PREVIOUS_ID and CRYPTO_KEK_PREVIOUS_BASE64 must be configured together');
  if (previousKek) validateBase64Key({ ...env, CRYPTO_KEK_PREVIOUS_BASE64: previousKek }, 'CRYPTO_KEK_PREVIOUS_BASE64');
  const accessKey = validateBase64Key(env, 'JWT_ACCESS_KEY_BASE64');
  const previousAccessKey = env.JWT_ACCESS_PREVIOUS_KEY_BASE64
    ? validateBase64Key(env, 'JWT_ACCESS_PREVIOUS_KEY_BASE64')
    : undefined;
  const previousAccessKeyId = env.JWT_ACCESS_PREVIOUS_KEY_ID?.trim();
  if (Boolean(previousAccessKey) !== Boolean(previousAccessKeyId)) {
    throw new Error(
      'JWT_ACCESS_PREVIOUS_KEY_BASE64 and JWT_ACCESS_PREVIOUS_KEY_ID must be configured together',
    );
  }
  const refreshKey = validateBase64Key(env, 'JWT_REFRESH_KEY_BASE64');
  const proxyHops = integer(env, 'TRUST_PROXY_HOPS', 0, 32);
  if (env.ALLOW_UNSAFE_DB_ROLE_FOR_TESTS === 'true' && nodeEnv !== 'test') {
    throw new Error('ALLOW_UNSAFE_DB_ROLE_FOR_TESTS is permitted only in test');
  }
  const result: AppConfig = {
    NODE_ENV: nodeEnv as AppConfig['NODE_ENV'],
    PORT: integer(env, 'PORT', 1, 65535),
    DATABASE_URL: dbUrl,
    REDIS_URL: redisUrl,
    CORS_ORIGINS: origins,
    TRUST_PROXY_HOPS: proxyHops,
    BODY_LIMIT: integer(env, 'BODY_LIMIT', 1024, 10_485_760),
    REQUEST_TIMEOUT_MS: integer(env, 'REQUEST_TIMEOUT_MS', 1000, 120_000),
    LOG_LEVEL: level as AppConfig['LOG_LEVEL'],
    JWT_ISSUER: required(env, 'JWT_ISSUER'),
    JWT_AUDIENCE: required(env, 'JWT_AUDIENCE'),
    JWT_ACCESS_KEY_BASE64: accessKey,
    JWT_ACCESS_KEY_ID: env.JWT_ACCESS_KEY_ID?.trim() || 'access-current',
    ...(previousAccessKey
      ? { JWT_ACCESS_PREVIOUS_KEY_BASE64: previousAccessKey }
      : {}),
    ...(previousAccessKeyId
      ? { JWT_ACCESS_PREVIOUS_KEY_ID: previousAccessKeyId }
      : {}),
    JWT_REFRESH_KEY_BASE64: refreshKey,
    JWT_ACCESS_TTL_SECONDS: integer(env, 'JWT_ACCESS_TTL_SECONDS', 60, 900),
    JWT_REFRESH_TTL_SECONDS: integer(
      env,
      'JWT_REFRESH_TTL_SECONDS',
      300,
      31_536_000,
    ),
    CRYPTO_KEY_PROVIDER: provider as AppConfig['CRYPTO_KEY_PROVIDER'],
    CRYPTO_KEK_ID: required(env, 'CRYPTO_KEK_ID'),
    CRYPTO_KEK_BASE64: keyMaterial,
    ...(previousKekId ? { CRYPTO_KEK_PREVIOUS_ID: previousKekId } : {}),
    ...(previousKek ? { CRYPTO_KEK_PREVIOUS_BASE64: previousKek } : {}),
    THROTTLE_TTL_MS: integer(env, 'THROTTLE_TTL_MS', 1000, 3_600_000),
    THROTTLE_LIMIT: integer(env, 'THROTTLE_LIMIT', 1, 10_000),
    ALLOW_UNSAFE_DB_ROLE_FOR_TESTS:
      env.ALLOW_UNSAFE_DB_ROLE_FOR_TESTS === 'true',
    TERMS_POLICY_VERSION: required(env, 'TERMS_POLICY_VERSION'),
    PRIVACY_POLICY_VERSION: required(env, 'PRIVACY_POLICY_VERSION'),
    PASSWORD_RESET_ENABLED: env.PASSWORD_RESET_ENABLED === 'true',
    REQUEST_MIN_DURATION_MINUTES: integer(
      {
        ...env,
        REQUEST_MIN_DURATION_MINUTES: env.REQUEST_MIN_DURATION_MINUTES ?? '30',
      },
      'REQUEST_MIN_DURATION_MINUTES',
      1,
      1440,
    ),
    REQUEST_MAX_DURATION_DAYS: integer(
      {
        ...env,
        REQUEST_MAX_DURATION_DAYS: env.REQUEST_MAX_DURATION_DAYS ?? '30',
      },
      'REQUEST_MAX_DURATION_DAYS',
      1,
      365,
    ),
    REQUEST_MIN_LEAD_MINUTES: integer(
      { ...env, REQUEST_MIN_LEAD_MINUTES: env.REQUEST_MIN_LEAD_MINUTES ?? '0' },
      'REQUEST_MIN_LEAD_MINUTES',
      0,
      525_600,
    ),
    REQUEST_START_PAST_TOLERANCE_SECONDS: integer(
      {
        ...env,
        REQUEST_START_PAST_TOLERANCE_SECONDS:
          env.REQUEST_START_PAST_TOLERANCE_SECONDS ?? '60',
      },
      'REQUEST_START_PAST_TOLERANCE_SECONDS',
      0,
      3600,
    ),
    REQUEST_OPEN_CAP_PER_USER: integer(
      {
        ...env,
        REQUEST_OPEN_CAP_PER_USER: env.REQUEST_OPEN_CAP_PER_USER ?? '5',
      },
      'REQUEST_OPEN_CAP_PER_USER',
      1,
      100,
    ),
    REQUEST_APPROVAL_MINIMUM_CONDITION: approvalCondition(
      env.REQUEST_APPROVAL_MINIMUM_CONDITION,
    ),
    HEALTH_DATA_POLICY_VERSION:
      env.HEALTH_DATA_POLICY_VERSION?.trim() || '2026-01',
    NOTIFICATION_QUEUE_MAX_DEPTH: integer({ ...env, NOTIFICATION_QUEUE_MAX_DEPTH: env.NOTIFICATION_QUEUE_MAX_DEPTH ?? '10000' }, 'NOTIFICATION_QUEUE_MAX_DEPTH', 100, 1_000_000),
    RETENTION_JUSTIFICATION_DAYS: integer({ ...env, RETENTION_JUSTIFICATION_DAYS: env.RETENTION_JUSTIFICATION_DAYS ?? '365' }, 'RETENTION_JUSTIFICATION_DAYS', 1, 3650),
    CHAIN_HEAD_HMAC_KEY_BASE64: env.CHAIN_HEAD_HMAC_KEY_BASE64 ? validateBase64Key(env, 'CHAIN_HEAD_HMAC_KEY_BASE64') : createHmac('sha256', Buffer.from(keyMaterial, 'base64')).update('accessloop:chain-head-signing:v1').digest('base64'),
    CHAIN_HEAD_SINK: sinkType(env.CHAIN_HEAD_SINK),
    CHAIN_HEAD_FILE: env.CHAIN_HEAD_FILE?.trim() || './var/audit-chain-heads.jsonl',
  };
  if (proxyHops > 0 && result.NODE_ENV === 'production') {
    // Numeric hops are deliberate; never enable Express trust-proxy with `true`.
  }
  return result;
}

function sinkType(raw: string | undefined): 'file' | 's3' {
  const value = raw?.trim() || 'file';
  if (value !== 'file' && value !== 's3') throw new Error('CHAIN_HEAD_SINK must be file or s3');
  return value;
}

function approvalCondition(
  raw: string | undefined,
): AppConfig['REQUEST_APPROVAL_MINIMUM_CONDITION'] {
  const value = raw?.trim() || 'FAIR';
  if (!['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'UNSAFE'].includes(value))
    throw new Error('REQUEST_APPROVAL_MINIMUM_CONDITION is invalid');
  return value as AppConfig['REQUEST_APPROVAL_MINIMUM_CONDITION'];
}

function validateBase64Key(env: NodeJS.ProcessEnv, key: string): string {
  const encoded = required(env, key);
  const decoded = Buffer.from(encoded, 'base64');
  if (decoded.length !== 32 || decoded.toString('base64') !== encoded) {
    throw new Error(`${key} must encode exactly 32 bytes`);
  }
  return encoded;
}
import { createHmac } from 'node:crypto';
