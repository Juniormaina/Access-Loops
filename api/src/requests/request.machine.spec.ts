import {
  transitionRequest,
  type RequestActor,
  type RequestEvent,
  type RequestState,
} from './request.machine.js';

describe('request state machine', () => {
  const states: RequestState[] = [
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'EXPIRED',
  ];
  const events: RequestEvent[] = ['APPROVE', 'REJECT', 'CANCEL', 'EXPIRE'];
  const actors: RequestActor[] = [
    'REQUESTER',
    'ORG_STAFF',
    'ORG_ADMIN',
    'ADMIN',
    'SYSTEM',
  ];
  it.each(
    states.flatMap((state) =>
      events.flatMap((event) =>
        actors.map((actor) => [state, event, actor] as const),
      ),
    ),
  )('enforces state/event/actor tuple %s/%s/%s', (state, event, actor) => {
    const expected =
      state === 'PENDING' &&
      (event === 'CANCEL'
        ? actor === 'REQUESTER'
        : event === 'EXPIRE'
          ? actor === 'SYSTEM'
          : ['ORG_STAFF', 'ORG_ADMIN', 'ADMIN'].includes(actor))
        ? (
            {
              APPROVE: 'APPROVED',
              REJECT: 'REJECTED',
              CANCEL: 'CANCELLED',
              EXPIRE: 'EXPIRED',
            } as const
          )[event]
        : undefined;
    if (expected) expect(transitionRequest(state, event, actor)).toBe(expected);
    else expect(() => transitionRequest(state, event, actor)).toThrow();
  });
});
