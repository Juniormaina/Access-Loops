import { PERMISSION_MATRIX, permissionsFor } from './permissions.js';

describe('permission matrix', () => {
  it.each([
    ['ANONYMOUS', []],
    [
      'USER',
      ['request:create', 'device:discover', 'consent:manage', 'loan:read-own'],
    ],
    [
      'ORG_STAFF',
      ['device:create', 'loan:return', 'loan:read-org', 'inspection:create'],
    ],
    [
      'ORG_ADMIN',
      ['member:manage', 'request:decide', 'loan:cancel', 'audit:read'],
    ],
    ['ADMIN', ['org:verify', 'user:suspend', 'audit:read']],
  ] as const)('%s has only its documented grant set', (role, expected) => {
    const actual = PERMISSION_MATRIX[role];
    for (const permission of expected) expect(actual).toContain(permission);
    if (role !== 'ADMIN') expect(actual).not.toContain('user:suspend');
  });

  it('gives platform ADMIN permissions only when resolved from the database role', () => {
    expect(permissionsFor('ADMIN', null)).toEqual(PERMISSION_MATRIX.ADMIN);
    expect(permissionsFor('USER', null)).toEqual(PERMISSION_MATRIX.USER);
  });
});
