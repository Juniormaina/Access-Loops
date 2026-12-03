import { DomainException } from '../common/errors/domain.exception.js';

export type LoanState = 'SCHEDULED' | 'ACTIVE' | 'RETURNED' | 'CANCELLED';
export type LoanEvent = 'HANDOVER' | 'RETURN' | 'CANCEL';
export type LoanActor = 'ORG_STAFF' | 'ORG_ADMIN' | 'ADMIN' | 'SYSTEM';

/** Pure loan state transition. Borrowers cannot move custody state. */
export function transitionLoan(
  state: LoanState,
  event: LoanEvent,
  actor: LoanActor,
): LoanState {
  if (
    !['ORG_STAFF', 'ORG_ADMIN', 'ADMIN'].includes(actor) ||
    (event === 'CANCEL' && actor !== 'ORG_ADMIN' && actor !== 'ADMIN')
  )
    throw new DomainException(
      'FORBIDDEN',
      'Loan transition is not allowed.',
      403,
    );
  if (event === 'HANDOVER' && state === 'SCHEDULED') return 'ACTIVE';
  if (event === 'RETURN' && state === 'ACTIVE') return 'RETURNED';
  if (event === 'CANCEL' && state === 'SCHEDULED') return 'CANCELLED';
  throw new DomainException(
    'INVALID_TRANSITION',
    'Loan transition is not allowed.',
    409,
  );
}
