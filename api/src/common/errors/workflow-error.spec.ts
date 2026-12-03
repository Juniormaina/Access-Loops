import { Prisma } from '@prisma/client';
import { DomainException } from './domain.exception.js';
import { mapWorkflowError } from './workflow-error.js';

describe('mapWorkflowError', () => {
  it('maps the database exclusion violation to a stable conflict', () => {
    const error = new Prisma.PrismaClientKnownRequestError('database error', {
      code: 'P2004',
      clientVersion: '6.19.3',
      meta: { database_error: '23P01' },
    });
    let caught: unknown;
    try {
      mapWorkflowError(error);
    } catch (value) {
      caught = value;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect(caught).toMatchObject({
      statusCode: 409,
      code: 'WORKFLOW_CONFLICT',
    });
  });
});
