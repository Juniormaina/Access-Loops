import { Prisma } from '@prisma/client';
import { ApiExceptionFilter } from './api-exception.filter.js';

describe('ApiExceptionFilter', () => {
  const filter = new ApiExceptionFilter();
  it.each([
    [
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
      409,
      'CONFLICT',
    ],
    [
      new Prisma.PrismaClientKnownRequestError('missing', {
        code: 'P2025',
        clientVersion: '6.19.3',
      }),
      404,
      'NOT_FOUND',
    ],
    [
      new Prisma.PrismaClientKnownRequestError('write conflict', {
        code: 'P2034',
        clientVersion: '6.19.3',
      }),
      409,
      'RETRYABLE_CONFLICT',
    ],
    [{ meta: { code: '23P01' } }, 409, 'LOAN_CONFLICT'],
    [{ meta: { code: '42501' } }, 404, 'NOT_FOUND'],
    [new Error('internal SQL and secret'), 500, 'INTERNAL_ERROR'],
  ])(
    'maps persistence error to safe HTTP fields',
    (exception, status, code) => {
      expect(filter.mapException(exception)).toMatchObject({ status, code });
      expect(filter.mapException(exception)).not.toHaveProperty('stack');
      expect(filter.mapException(exception)).not.toHaveProperty(
        'message',
        'internal SQL and secret',
      );
    },
  );
});
