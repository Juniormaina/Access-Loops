/** Reserved interface for a later TOTP/WebAuthn implementation. */
export interface MfaService {
  /** Indicates whether the account must satisfy a second factor. */
  isRequired(userId: string): Promise<boolean>;
  /** Verifies one submitted second-factor proof for an account. */
  verify(userId: string, proof: string): Promise<boolean>;
}
