import type { NextFunction, Request, Response } from 'express';

/** Converts Express body-parser failures to the API's stable public error envelope. */
export function bodyParserErrorMiddleware(
  error: unknown,
  request: Request & { requestId?: string },
  response: Response,
  next: NextFunction,
): void {
  const type =
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    typeof error.type === 'string'
      ? error.type
      : undefined;
  if (type === 'entity.too.large') {
    response
      .status(413)
      .json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body exceeds the configured limit.',
          requestId: request.requestId ?? 'unavailable',
        },
      });
    return;
  }
  if (type === 'entity.parse.failed') {
    response
      .status(400)
      .json({
        error: {
          code: 'INVALID_JSON',
          message: 'Request body is not valid JSON.',
          requestId: request.requestId ?? 'unavailable',
        },
      });
    return;
  }
  next(error);
}
