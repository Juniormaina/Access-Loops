import { Prisma } from '@prisma/client';
import { DomainException } from './domain.exception.js';

/** Converts database uniqueness and exclusion violations into stable workflow conflicts. */
export function mapWorkflowError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const detail = JSON.stringify(error.meta ?? {});
    if (
      error.code === 'P2002' ||
      (['P2004', 'P2010'].includes(error.code) && detail.includes('23P01'))
    ) {
      throw new DomainException(
        'WORKFLOW_CONFLICT',
        'The requested workflow change conflicts with current inventory.',
        409,
      );
    }
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.includes('23P01')
  ) {
    throw new DomainException(
      'WORKFLOW_CONFLICT',
      'The requested workflow change conflicts with current inventory.',
      409,
    );
  }
  throw error;
}
