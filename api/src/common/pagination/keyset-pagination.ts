/** Cursor fields are stable keys for timestamp and id ordering. */
export interface PageCursor {
  readonly createdAt: string;
  readonly id: string;
}
/** Validated keyset pagination options. */
export interface PageOptions {
  readonly limit: number;
  readonly cursor?: PageCursor;
}

/** Encodes cursor data as URL-safe opaque text. */
export function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/** Parses pagination options and rejects malformed cursor shapes. */
export function parsePageOptions(
  rawLimit?: string,
  rawCursor?: string,
): PageOptions {
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new Error('limit must be between 1 and 100');
  if (rawCursor === undefined) return { limit };
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(rawCursor, 'base64url').toString('utf8'));
  } catch {
    throw new Error('cursor is invalid');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('createdAt' in parsed) ||
    !('id' in parsed)
  )
    throw new Error('cursor is invalid');
  const value = parsed as Record<string, unknown>;
  if (
    Object.keys(value).some((key) => !['createdAt', 'id'].includes(key)) ||
    typeof value.createdAt !== 'string' ||
    typeof value.id !== 'string' ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    value.id.length > 64
  )
    throw new Error('cursor is invalid');
  return { limit, cursor: { createdAt: value.createdAt, id: value.id } };
}
