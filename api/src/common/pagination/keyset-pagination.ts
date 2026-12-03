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
  maxLimit = 100,
): PageOptions {
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    !Number.isInteger(maxLimit) ||
    maxLimit < 1 ||
    limit > maxLimit
  )
    throw new Error(`limit must be between 1 and ${maxLimit}`);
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
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.id,
    )
  )
    throw new Error('cursor is invalid');
  return { limit, cursor: { createdAt: value.createdAt, id: value.id } };
}
