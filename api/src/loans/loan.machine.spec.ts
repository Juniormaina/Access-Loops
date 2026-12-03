import {
  transitionLoan,
  type LoanActor,
  type LoanEvent,
  type LoanState,
} from './loan.machine.js';

describe('loan state machine', () => {
  const states: LoanState[] = ['SCHEDULED', 'ACTIVE', 'RETURNED', 'CANCELLED'];
  const events: LoanEvent[] = ['HANDOVER', 'RETURN', 'CANCEL'];
  const actors: LoanActor[] = ['ORG_STAFF', 'ORG_ADMIN', 'ADMIN', 'SYSTEM'];
  it.each(
    states.flatMap((state) =>
      events.flatMap((event) =>
        actors.map((actor) => [state, event, actor] as const),
      ),
    ),
  )('enforces state/event/actor tuple %s/%s/%s', (state, event, actor) => {
    const allowedActor =
      actor === 'ORG_ADMIN' ||
      actor === 'ADMIN' ||
      (actor === 'ORG_STAFF' && event !== 'CANCEL');
    const expected =
      allowedActor && event === 'HANDOVER' && state === 'SCHEDULED'
        ? 'ACTIVE'
        : allowedActor && event === 'RETURN' && state === 'ACTIVE'
          ? 'RETURNED'
          : allowedActor && event === 'CANCEL' && state === 'SCHEDULED'
            ? 'CANCELLED'
            : undefined;
    if (expected) expect(transitionLoan(state, event, actor)).toBe(expected);
    else expect(() => transitionLoan(state, event, actor)).toThrow();
  });
});
