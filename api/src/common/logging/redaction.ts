/** Pino-compatible redaction paths; request bodies are not logged at all. */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers.set-cookie',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.refreshToken',
  '*.justification',
  '*.email',
  '*.name',
  '*.notes',
  '*.mfaSecret',
] as const;
