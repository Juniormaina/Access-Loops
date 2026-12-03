import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { CHAIN_HEAD_SINK, type ChainHeadSink, type SignedChainHead } from './chain-head-sink.js';

/** Exports one bounded page of chain heads signed with a configured HMAC key. */
@Injectable()
export class ChainHeadExportService {
  constructor(private readonly contexts: DbContextService, private readonly audit: AuditService, private readonly config: ConfigService, @Inject(CHAIN_HEAD_SINK) private readonly sink: ChainHeadSink) {}
  async exportBatch(): Promise<number> {
    const key = Buffer.from(this.config.getOrThrow<string>('CHAIN_HEAD_HMAC_KEY_BASE64'), 'base64');
    return this.contexts.runAsSystem('audit.chain_head.export', async (tx) => {
      const state = await tx.$queryRaw<Array<{ last_chain_key: string }>>`SELECT last_chain_key FROM chain_head_export_state WHERE singleton = true FOR UPDATE`;
      let cursor = state[0]?.last_chain_key ?? '';
      let heads = await tx.$queryRaw<Array<{ chain_key: string; chain_seq: bigint; row_hash: string; created_at: Date }>>`
        SELECT DISTINCT ON (chain_key) chain_key, chain_seq, row_hash, created_at FROM audit_logs WHERE chain_key > ${cursor} ORDER BY chain_key, chain_seq DESC LIMIT 100
      `;
      if (heads.length === 0 && cursor) {
        cursor = '';
        heads = await tx.$queryRaw<Array<{ chain_key: string; chain_seq: bigint; row_hash: string; created_at: Date }>>`
          SELECT DISTINCT ON (chain_key) chain_key, chain_seq, row_hash, created_at FROM audit_logs ORDER BY chain_key, chain_seq DESC LIMIT 100
        `;
      }
      for (const row of heads) {
        const values = { chainKey: row.chain_key, chainSeq: row.chain_seq.toString(), rowHash: row.row_hash, timestamp: row.created_at.toISOString() };
        const signature = createHmac('sha256', key).update(JSON.stringify(values), 'utf8').digest('base64url');
        const record: SignedChainHead = { ...values, signature };
        await this.sink.write(record);
      }
      const last = heads.length === 100 ? heads.at(-1)?.chain_key ?? '' : '';
      await tx.$executeRaw`UPDATE chain_head_export_state SET last_chain_key = ${last} WHERE singleton = true`;
      return heads.length;
    }, (tx, reason) => this.audit.writeSystemAction(tx, reason));
  }
}
