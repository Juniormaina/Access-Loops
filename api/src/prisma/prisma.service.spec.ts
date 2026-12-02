import { assertSafeDatabaseRole } from './prisma.service.js';

describe('assertSafeDatabaseRole', () => {
  const safeRole = { rolsuper: false, rolbypassrls: false, owns_tables: false };
  it('accepts a restricted application role', () => {
    expect(() => assertSafeDatabaseRole(safeRole)).not.toThrow();
  });
  it.each([
    [{ ...safeRole, rolsuper: true }],
    [{ ...safeRole, rolbypassrls: true }],
    [{ ...safeRole, owns_tables: true }],
    [undefined],
  ])('rejects privileged or missing database role facts', (role) => {
    expect(() => assertSafeDatabaseRole(role)).toThrow('must be non-owner');
  });
});
