import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Queue } from 'bullmq';
const schedules = [
  ['expire-pending-requests', 60_000, 'expire_requests'],
  ['loan-reminders', 300_000, 'loan_reminders'],
  ['purge-expired-secrets', 3_600_000, 'purge_expired'],
  ['verify-audit-chains', 3_600_000, 'verify_audit'],
  ['export-audit-chain-heads', 3_600_000, 'export_chain_heads'],
  ['rotate-encryption-keys', 3_600_000, 'rotate_kek'],
  ['retain-justifications', 86_400_000, 'retain_justifications'],
] as const;
/** Creates one stable v6 Job Scheduler per maintenance task across worker instances. */
@Injectable()
export class JobsScheduler implements OnModuleInit {
  private readonly logger = new Logger(JobsScheduler.name);
  constructor(@InjectQueue('maintenance') private readonly queue: Queue) {}
  async onModuleInit(): Promise<void> {
    for (const [id, every, task] of schedules) {
      await this.queue.upsertJobScheduler(id, { every }, { name: 'maintenance', data: { task }, opts: { attempts: 5, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: { count: 1000, age: 86_400 }, removeOnFail: { count: 1000, age: 604_800 } } });
    }
    this.logger.log('Maintenance job schedulers are registered');
  }
}
