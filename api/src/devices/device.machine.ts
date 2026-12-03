import { DomainException } from '../common/errors/domain.exception.js';
import type { ConditionGrade, DeviceStatus } from '@prisma/client';

export type InspectionOutcome = 'RESTOCK' | 'REPAIR' | 'RETIRE';
export type DeviceEvent =
  'APPROVE' | 'LOAN_CANCEL' | 'HANDOVER' | 'RETURN' | 'INSPECT';
export type DeviceActor = 'ORG_STAFF' | 'ORG_ADMIN' | 'ADMIN' | 'SYSTEM';
export interface DeviceEventData {
  readonly grade?: ConditionGrade;
  readonly sanitised?: boolean;
  readonly outcome?: InspectionOutcome;
}

/** Pure inventory state machine shared by request, loan and inspection workflows. */
export function transitionDevice(
  state: DeviceStatus,
  event: DeviceEvent,
  actor: DeviceActor,
  data: DeviceEventData = {},
): DeviceStatus {
  if (!['ORG_STAFF', 'ORG_ADMIN', 'ADMIN'].includes(actor))
    throw new DomainException(
      'FORBIDDEN',
      'Device transition is not allowed.',
      403,
    );
  if (event === 'LOAN_CANCEL' && actor !== 'ORG_ADMIN' && actor !== 'ADMIN')
    throw new DomainException(
      'FORBIDDEN',
      'Device transition is not allowed.',
      403,
    );
  if (event === 'APPROVE' && state === 'AVAILABLE') return 'RESERVED';
  if (event === 'LOAN_CANCEL' && state === 'RESERVED') return 'AVAILABLE';
  if (event === 'HANDOVER' && state === 'RESERVED') return 'ON_LOAN';
  if (event === 'RETURN' && state === 'ON_LOAN') return 'PENDING_INSPECTION';
  if (event === 'INSPECT') {
    if (!data.grade || !data.outcome || data.sanitised === undefined)
      throw new DomainException(
        'VALIDATION_ERROR',
        'Inspection result is incomplete.',
        400,
      );
    if (
      data.outcome === 'RESTOCK' &&
      (!data.sanitised || !['EXCELLENT', 'GOOD', 'FAIR'].includes(data.grade))
    )
      throw new DomainException(
        'INVALID_INSPECTION',
        'Restock requires sanitisation and a usable condition grade.',
        400,
      );
    if (state === 'RETIRED')
      throw new DomainException(
        'INVALID_TRANSITION',
        'Retired devices are terminal.',
        409,
      );
    if (!['PENDING_INSPECTION', 'IN_REPAIR', 'AVAILABLE'].includes(state))
      throw new DomainException(
        'INVALID_TRANSITION',
        'Inspection is not allowed in this device state.',
        409,
      );
    if (
      data.outcome === 'RETIRE' ||
      (data.grade === 'UNSAFE' && data.outcome !== 'REPAIR')
    )
      return 'RETIRED';
    if (data.outcome === 'REPAIR' || data.grade === 'POOR') return 'IN_REPAIR';
    return 'AVAILABLE';
  }
  throw new DomainException(
    'INVALID_TRANSITION',
    'Device transition is not allowed.',
    409,
  );
}
