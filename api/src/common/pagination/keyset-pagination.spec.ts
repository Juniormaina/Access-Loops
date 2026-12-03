import { parsePageOptions } from './keyset-pagination.js';

describe('parsePageOptions', () => {
  it('enforces the caller-supplied result cap', () => {
    expect(() => parsePageOptions('51', undefined, 50)).toThrow(
      'limit must be between 1 and 50',
    );
  });
  it('rejects malformed cursors', () => {
    expect(() => parsePageOptions('20', 'not-a-cursor', 50)).toThrow(
      'cursor is invalid',
    );
  });
  it('rejects cursor ids that are not UUIDs', () => {
    const cursor = Buffer.from(
      JSON.stringify({
        createdAt: '2030-01-01T00:00:00.000Z',
        id: 'not-an-id',
      }),
    ).toString('base64url');
    expect(() => parsePageOptions('20', cursor, 50)).toThrow(
      'cursor is invalid',
    );
  });
});
