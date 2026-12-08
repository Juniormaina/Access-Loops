// Load the API's local Redis credentials before setting test defaults. Jest's
// setup file runs before Nest ConfigModule loads .env, so otherwise the hardcoded
// unauthenticated localhost URL masks the configured REDIS_URL.
require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../.env'),
});

process.env.NODE_ENV = 'test';
process.env.PORT = '3000';
process.env.DATABASE_URL =
  'postgresql://accessloop_app:placeholder@localhost:5432/accessloop_test';
process.env.REDIS_URL =
  process.env.E2E_REDIS_URL || process.env.REDIS_URL || 'redis://localhost:6379';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.TRUST_PROXY_HOPS = '0';
process.env.BODY_LIMIT = '1048576';
process.env.REQUEST_TIMEOUT_MS = '15000';
process.env.LOG_LEVEL = 'info';
process.env.JWT_ISSUER = 'https://api.example.test';
process.env.JWT_AUDIENCE = 'accessloop-api';
process.env.JWT_ACCESS_KEY_BASE64 = Buffer.alloc(32, 1).toString('base64');
process.env.JWT_ACCESS_KEY_ID = 'e2e-current';
process.env.JWT_REFRESH_KEY_BASE64 = Buffer.alloc(32, 2).toString('base64');
process.env.JWT_ACCESS_TTL_SECONDS = '900';
process.env.JWT_REFRESH_TTL_SECONDS = '2592000';
process.env.CRYPTO_KEY_PROVIDER = 'env';
process.env.CRYPTO_KEK_ID = 'test-key';
process.env.CRYPTO_KEK_BASE64 = Buffer.alloc(32).toString('base64');
process.env.THROTTLE_TTL_MS = '60000';
process.env.THROTTLE_LIMIT = '60';
process.env.TERMS_POLICY_VERSION = 'terms-e2e-v1';
process.env.PRIVACY_POLICY_VERSION = 'privacy-e2e-v1';
process.env.HEALTH_DATA_POLICY_VERSION = 'health-test-v1';
process.env.PASSWORD_RESET_ENABLED = 'false';
process.env.ALLOW_UNSAFE_DB_ROLE_FOR_TESTS = 'false';
