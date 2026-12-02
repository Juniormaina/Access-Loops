/** A safe domain error suitable for mapping to a stable public error code. */
export class DomainException extends Error {
  /** Creates a domain exception with an HTTP status and stable code. */
  constructor(
    readonly code: string,
    message: string,
    readonly statusCode: number,
    readonly details?: Readonly<Record<string, string>>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
