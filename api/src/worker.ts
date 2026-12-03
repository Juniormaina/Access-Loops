import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NotificationsWorkerModule } from './notifications/worker.module.js';

/** Starts only queue consumers; deployment scales this process independently of HTTP. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(NotificationsWorkerModule, { bufferLogs: true });
  app.enableShutdownHooks();
}
void bootstrap().catch((error: unknown) => {
  process.stderr.write(`Worker startup failed (${error instanceof Error ? error.name : 'UnknownError'}).\n`);
  process.exitCode = 1;
});
