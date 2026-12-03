import { validateEnvironment } from './env.validation.js';

const validEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL: 'postgresql://app:secret@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  CORS_ORIGINS: 'https://app.example.test',
  TRUST_PROXY_HOPS: '0',
  BODY_LIMIT: '1048576',
  REQUEST_TIMEOUT_MS: '15000',
  LOG_LEVEL: 'info',
  JWT_ISSUER: 'https://api.example.test',
  JWT_AUDIENCE: 'accessloop-api',
  JWT_ACCESS_KEY_BASE64: Buffer.alloc(32, 1).toString('base64'),
  JWT_ACCESS_KEY_ID: 'test-current',
  JWT_REFRESH_KEY_BASE64: Buffer.alloc(32, 2).toString('base64'),
  JWT_ACCESS_TTL_SECONDS: '900',
  JWT_REFRESH_TTL_SECONDS: '2592000',
  CRYPTO_KEY_PROVIDER: 'env',
  CRYPTO_KEK_ID: 'test-key',
  CRYPTO_KEK_BASE64: Buffer.alloc(32).toString('base64'),
  THROTTLE_TTL_MS: '60000',
  THROTTLE_LIMIT: '60',
  TERMS_POLICY_VERSION: 'terms-v1',
  PRIVACY_POLICY_VERSION: 'privacy-v1',
  PASSWORD_RESET_ENABLED: 'false',
  REQUEST_MIN_DURATION_MINUTES: '30',
  REQUEST_MAX_DURATION_DAYS: '30',
  REQUEST_MIN_LEAD_MINUTES: '0',
  REQUEST_START_PAST_TOLERANCE_SECONDS: '60',
  REQUEST_OPEN_CAP_PER_USER: '5',
};

describe('validateEnvironment', () => {
  it('normalizes exact CORS origins and numeric settings', () => {
    const config = validateEnvironment(validEnv);
    expect(config.PORT).toBe(3000);
    expect(config.CORS_ORIGINS).toEqual(['https://app.example.test']);
  });

  it.each([
    ['missing DB URL', { DATABASE_URL: undefined }],
    ['boolean trust proxy', { TRUST_PROXY_HOPS: 'true' }],
    ['wildcard origin', { CORS_ORIGINS: '*' }],
    ['invalid provider key size', { CRYPTO_KEK_BASE64: 'c2hvcnQ=' }],
    [
      'unsafe role flag outside tests',
      { NODE_ENV: 'production', ALLOW_UNSAFE_DB_ROLE_FOR_TESTS: 'true' },
    ],
  ])('rejects %s', (_label, override) => {
    expect(() => validateEnvironment({ ...validEnv, ...override })).toThrow();
  });
});
