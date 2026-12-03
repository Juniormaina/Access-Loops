import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ChainHeadSink, SignedChainHead } from './chain-head-sink.js';
/** Local append-only JSONL adapter for development and controlled exports. */
@Injectable()
export class FileChainHeadSink implements ChainHeadSink {
  constructor(private readonly config: ConfigService) {}
  async write(head: SignedChainHead): Promise<void> { const path = this.config.getOrThrow<string>('CHAIN_HEAD_FILE'); await mkdir(dirname(path), { recursive: true, mode: 0o700 }); await appendFile(path, `${JSON.stringify(head)}\n`, { encoding: 'utf8', mode: 0o600 }); }
}
