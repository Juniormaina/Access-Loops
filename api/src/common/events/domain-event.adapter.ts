import { Injectable } from '@nestjs/common';
import type { DomainEvent, DomainEventPort } from './domain-event.port.js';

/** Phase 1 post-commit adapter records dispatch without retaining payloads; Step 6 binds BullMQ. */
@Injectable()
export class DomainEventAdapter implements DomainEventPort {
  dispatch(event: DomainEvent): Promise<void> {
    void event;
    return Promise.resolve();
  }
}
