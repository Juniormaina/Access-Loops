/** A key reference returned by a key-management provider. */
export interface KekReference {
  readonly id: string;
  readonly key: Buffer;
}
/** Supplies the active KEK and historical KEKs needed to unwrap old envelopes. */
export interface KeyProvider {
  /** Returns the KEK currently used to wrap new data keys. */
  current(): Promise<KekReference>;
  /** Resolves a historical KEK by stable key id. */
  byId(id: string): Promise<KekReference>;
}
/** Nest injection token for a KeyProvider implementation. */
export const KEY_PROVIDER = Symbol('KEY_PROVIDER');
