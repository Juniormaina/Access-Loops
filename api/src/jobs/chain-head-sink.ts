/** A signed exported audit chain head. */
export interface SignedChainHead { readonly chainKey: string; readonly chainSeq: string; readonly rowHash: string; readonly timestamp: string; readonly signature: string; }
/** Durable sink abstraction for tamper-evident external chain-head checkpoints. */
export interface ChainHeadSink { write(head: SignedChainHead): Promise<void>; }
export const CHAIN_HEAD_SINK = Symbol('CHAIN_HEAD_SINK');
