/** Workflow events contain identifiers only and are dispatched after commit. */
export interface DomainEvent {
  readonly type:
    | 'request.created'
    | 'request.approved'
    | 'request.rejected'
    | 'loan.handed_over'
    | 'loan.returned'
    | 'device.inspected';
  readonly ids: Readonly<Record<string, string>>;
}
/** Step 6 supplies the BullMQ implementation; workflow services depend only on this port. */
export interface DomainEventPort {
  dispatch(event: DomainEvent): Promise<void>;
}
export const DOMAIN_EVENT_PORT = Symbol('DOMAIN_EVENT_PORT');
