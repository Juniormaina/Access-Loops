import { jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { NotificationEventsService, type NotificationPayload } from './notification-events.service.js';

describe('NotificationEventsService', () => {
  const payload: NotificationPayload = { type: 'request.approved', recipientUserId: '11111111-1111-4111-8111-111111111111', entityId: '22222222-2222-4222-8222-222222222222', locale: 'en' };
  it('enqueues only allow-listed identifiers without PII', async () => {
    const captured: NotificationPayload[] = []; let added = 0;
    const queue = { getJobCounts: () => Promise.resolve({ waiting: 0 }), add: (_name: string, value: NotificationPayload) => { captured.push(value); added += 1; return Promise.resolve({} as never); } } as unknown as Queue;
    const config = { getOrThrow: jest.fn().mockReturnValue(100) } as unknown as ConfigService;
    const service = new NotificationEventsService(queue, {} as never, {} as never, config);
    await expect(service.enqueue(payload)).resolves.toBe(true);
    const serialized = JSON.stringify(captured[0]);
    expect(serialized).toBe(JSON.stringify(payload));
    expect(serialized).not.toMatch(/email|name|health|justification|phone/i);
    expect(added).toBe(1);
  });
  it('rejects enqueue at the configured depth threshold', async () => {
    let added = 0;
    const queue = { getJobCounts: () => Promise.resolve({ waiting: 50, active: 50 }), add: () => { added += 1; return Promise.resolve({} as never); } } as unknown as Queue;
    const config = { getOrThrow: jest.fn().mockReturnValue(100) } as unknown as ConfigService;
    const service = new NotificationEventsService(queue, {} as never, {} as never, config);
    await expect(service.enqueue(payload)).resolves.toBe(false);
    expect(added).toBe(0);
  });
  it('logs and degrades when Redis is unavailable', async () => {
    const queue = { getJobCounts: jest.fn().mockRejectedValue(new Error('offline')), add: jest.fn() } as unknown as Queue;
    const config = { getOrThrow: jest.fn().mockReturnValue(100) } as unknown as ConfigService;
    const service = new NotificationEventsService(queue, {} as never, {} as never, config);
    await expect(service.enqueue(payload)).resolves.toBe(false);
  });
});
