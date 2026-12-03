import { Injectable, Logger } from '@nestjs/common';

/** Minimal delivery channel contract; providers are intentionally out of scope. */
export interface NotificationChannel {
  /** Delivers a typed event to the resolved address without exposing its content. */
  send(input: { readonly type: string; readonly address: string; readonly entityId: string; readonly locale: string }): Promise<void>;
}
export const NOTIFICATION_CHANNEL = Symbol('NOTIFICATION_CHANNEL');

/** Safe Phase 1 email stub: emits only a masked address and event identifier. */
@Injectable()
export class EmailChannel implements NotificationChannel {
  private readonly logger = new Logger(EmailChannel.name);
  send(input: { readonly type: string; readonly address: string; readonly entityId: string; readonly locale: string }): Promise<void> {
    const [local, domain] = input.address.split('@');
    this.logger.log({ type: input.type, recipient: `${local?.slice(0, 1) ?? '*'}***@${domain ?? '***'}`, entityId: input.entityId, locale: input.locale }, 'Notification delivery stub');
    return Promise.resolve();
  }
}

/** Future delivery channels; intentionally have no implementation in Phase 1. */
export type SmsChannel = NotificationChannel;
/** Future delivery channels; intentionally have no implementation in Phase 1. */
export type WhatsAppChannel = NotificationChannel;
