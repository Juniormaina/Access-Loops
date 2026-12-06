import { redactSecrets } from './common/redact-secrets.js';

describe('main bootstrap error handler', () => {
  it('redacts connection credentials from messages', () => {
    const input =
      'connect ECONNREFUSED postgres://user:secret@db.example.com:5432/app';
    const out = redactSecrets(input);
    expect(out).toContain('postgres://user:[REDACTED]@db.example.com:5432/app');
    expect(out).not.toContain('secret');
  });

  it('preserves non-sensitive text', () => {
    expect(redactSecrets('boom')).toBe('boom');
  });
});
