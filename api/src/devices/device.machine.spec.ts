import {
  transitionDevice,
  type DeviceActor,
  type DeviceEvent,
} from './device.machine.js';
import type { ConditionGrade, DeviceStatus } from '@prisma/client';

describe('device state machine', () => {
  const states: DeviceStatus[] = [
    'AVAILABLE',
    'RESERVED',
    'ON_LOAN',
    'PENDING_INSPECTION',
    'IN_REPAIR',
    'RETIRED',
  ];
  const actors: DeviceActor[] = ['ORG_STAFF', 'ORG_ADMIN', 'ADMIN', 'SYSTEM'];
  const events: DeviceEvent[] = [
    'APPROVE',
    'LOAN_CANCEL',
    'HANDOVER',
    'RETURN',
    'INSPECT',
  ];
  it.each(
    states.flatMap((state) =>
      events.flatMap((event) =>
        actors.map((actor) => [state, event, actor] as const),
      ),
    ),
  )('enforces state/event/actor tuple %s/%s/%s', (state, event, actor) => {
    const data =
      event === 'INSPECT'
        ? {
            grade: 'GOOD' as ConditionGrade,
            sanitised: true,
            outcome: 'RESTOCK' as const,
          }
        : {};
    const canTransition =
      actor !== 'SYSTEM' &&
      (event !== 'LOAN_CANCEL' || actor === 'ORG_ADMIN' || actor === 'ADMIN');
    const expected =
      canTransition && event === 'APPROVE' && state === 'AVAILABLE'
        ? 'RESERVED'
        : canTransition && event === 'LOAN_CANCEL' && state === 'RESERVED'
          ? 'AVAILABLE'
          : canTransition && event === 'HANDOVER' && state === 'RESERVED'
            ? 'ON_LOAN'
            : canTransition && event === 'RETURN' && state === 'ON_LOAN'
              ? 'PENDING_INSPECTION'
              : canTransition &&
                  event === 'INSPECT' &&
                  ['PENDING_INSPECTION', 'IN_REPAIR', 'AVAILABLE'].includes(
                    state,
                  )
                ? 'AVAILABLE'
                : undefined;
    if (expected)
      expect(transitionDevice(state, event, actor, data)).toBe(expected);
    else expect(() => transitionDevice(state, event, actor, data)).toThrow();
  });
  it.each([
    ['UNSAFE', 'RESTOCK', true],
    ['POOR', 'RESTOCK', true],
    ['GOOD', 'RESTOCK', false],
  ] as const)(
    'rejects unsafe restock matrix %s/%s/sanitised=%s',
    (grade, outcome, sanitised) => {
      expect(() =>
        transitionDevice('PENDING_INSPECTION', 'INSPECT', 'ORG_STAFF', {
          grade: grade as ConditionGrade,
          outcome,
          sanitised,
        }),
      ).toThrow();
    },
  );
  it('forces unsafe equipment to repair or retirement', () => {
    expect(
      transitionDevice('PENDING_INSPECTION', 'INSPECT', 'ORG_STAFF', {
        grade: 'UNSAFE',
        sanitised: false,
        outcome: 'REPAIR',
      }),
    ).toBe('IN_REPAIR');
    expect(
      transitionDevice('PENDING_INSPECTION', 'INSPECT', 'ORG_STAFF', {
        grade: 'UNSAFE',
        sanitised: false,
        outcome: 'RETIRE',
      }),
    ).toBe('RETIRED');
  });
});
