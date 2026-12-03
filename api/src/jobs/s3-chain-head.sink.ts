import { Injectable, Logger } from '@nestjs/common';
import type { ChainHeadSink, SignedChainHead } from './chain-head-sink.js';
/** S3-compatible integration boundary; provider SDK, retention, and Object Lock setup are UNVERIFIED. */
@Injectable()
export class S3ChainHeadSink implements ChainHeadSink {
  private readonly logger = new Logger(S3ChainHeadSink.name);
  write(head: SignedChainHead): Promise<void> { void head; this.logger.error('S3 chain-head sink is not configured'); return Promise.reject(new Error('S3 chain-head sink adapter is a stub')); }
}
