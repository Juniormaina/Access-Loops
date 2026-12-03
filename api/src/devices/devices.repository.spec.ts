import { escapeLikeWildcards } from './devices.repository.js';

describe('escapeLikeWildcards', () => {
  it('escapes SQL LIKE wildcard and escape characters as literal input', () => {
    expect(escapeLikeWildcards("%_\\' OR 1=1 --")).toBe("\\%\\_\\\\' OR 1=1 --");
  });
});
