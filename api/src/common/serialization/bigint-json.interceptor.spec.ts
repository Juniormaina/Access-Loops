import { toJsonSafe } from './bigint-json.interceptor.js';
import { Expose, instanceToPlain } from 'class-transformer';

class SafeResponse {
  @Expose()
  id = 'public-id';
  passwordHash = 'must-not-serialize';
  healthNotes = 'special category data';
}

describe('toJsonSafe', () => {
  it('converts BigInt to decimal text without throwing during JSON serialization', () => {
    expect(toJsonSafe({ id: 42n })).toEqual({ id: '42' });
  });
  it('serializes only explicitly exposed response fields', () => {
    expect(
      instanceToPlain(new SafeResponse(), { excludeExtraneousValues: true }),
    ).toEqual({ id: 'public-id' });
  });
});
