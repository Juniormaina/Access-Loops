import { scrubAuditMetadata } from './audit.service.js';

describe('scrubAuditMetadata', () => {
  it('accepts allow-listed operational fields', () => {
    expect(scrubAuditMetadata({ status: 'loan.returned' })).toEqual({
      status: 'loan.returned',
    });
  });
  it.each([
    { email: 'person@example.test' },
    { justification: 'medical detail' },
    { diagnostic: 'health' },
    { unknownField: 'value' },
    { status: { nested: true } },
    { reason: 'Scheduled by Rehema' },
  ])('rejects sensitive or unapproved metadata %#', (metadata) => {
    expect(() => scrubAuditMetadata(metadata)).toThrow();
  });
});
