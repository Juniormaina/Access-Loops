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
  readonly THROTTLE_TTL_MS: number;
  readonly THROTTLE_LIMIT: number;
  readonly ALLOW_UNSAFE_DB_ROLE_FOR_TESTS: boolean;
  readonly TERMS_POLICY_VERSION: string;
  readonly PRIVACY_POLICY_VERSION: string;
  readonly PASSWORD_RESET_ENABLED: boolean;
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
    THROTTLE_TTL_MS: integer(env, 'THROTTLE_TTL_MS', 1000, 3_600_000),
    THROTTLE_LIMIT: integer(env, 'THROTTLE_LIMIT', 1, 10_000),
    ALLOW_UNSAFE_DB_ROLE_FOR_TESTS:
      env.ALLOW_UNSAFE_DB_ROLE_FOR_TESTS === 'true',
    TERMS_POLICY_VERSION: required(env, 'TERMS_POLICY_VERSION'),
    PRIVACY_POLICY_VERSION: required(env, 'PRIVACY_POLICY_VERSION'),
    PASSWORD_RESET_ENABLED: env.PASSWORD_RESET_ENABLED === 'true',
  };
  if (proxyHops > 0 && result.NODE_ENV === 'production') {
    // Numeric hops are deliberate; never enable Express trust-proxy with `true`.
  }
  return result;
}

function validateBase64Key(env: NodeJS.ProcessEnv, key: string): string {
  const encoded = required(env, key);
  const decoded = Buffer.from(encoded, 'base64');
  if (decoded.length !== 32 || decoded.toString('base64') !== encoded) {
    throw new Error(`${key} must encode exactly 32 bytes`);
  }
  return encoded;
}
