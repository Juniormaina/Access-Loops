import { DomainException } from '../common/errors/domain.exception.js';

export type RequestState =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type RequestEvent = 'APPROVE' | 'REJECT' | 'CANCEL' | 'EXPIRE';
export type RequestActor =
  'REQUESTER' | 'ORG_STAFF' | 'ORG_ADMIN' | 'ADMIN' | 'SYSTEM';

/** Pure request state transition; role and current state are both checked here. */
export function transitionRequest(
  state: RequestState,
  event: RequestEvent,
  actor: RequestActor,
): RequestState {
  const allowed =
    event === 'CANCEL'
      ? actor === 'REQUESTER'
      : event === 'EXPIRE'
        ? actor === 'SYSTEM'
        : ['ORG_STAFF', 'ORG_ADMIN', 'ADMIN'].includes(actor);
  if (!allowed || state !== 'PENDING')
    throw new DomainException(
      'INVALID_TRANSITION',
      'Request transition is not allowed.',
      409,
    );
  switch (event) {
    case 'APPROVE':
      return 'APPROVED';
    case 'REJECT':
      return 'REJECTED';
    case 'CANCEL':
      return 'CANCELLED';
    case 'EXPIRE':
      return 'EXPIRED';
  }
}
