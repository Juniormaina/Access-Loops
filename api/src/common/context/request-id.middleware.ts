import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

/** Adds a validated correlation ID to request state and the response header. */
export function requestIdMiddleware(
  request: Request & { requestId?: string; id?: string },
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.header('x-request-id');
  const loggerId = request.id;
  const requestId =
    incoming && REQUEST_ID_PATTERN.test(incoming)
      ? incoming
      : loggerId && REQUEST_ID_PATTERN.test(loggerId)
        ? loggerId
        : randomUUID();
  request.requestId = requestId;
  response.setHeader('x-request-id', requestId);
  next();
}
