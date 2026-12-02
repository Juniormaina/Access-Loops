import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';

/** Converts BigInt to a decimal string while preserving normal JSON serialization rules. */
export function toJsonSafe(value: unknown): unknown {
  const serialized = JSON.stringify(value, (_key: string, item: unknown) =>
    typeof item === 'bigint' ? item.toString() : item,
  );
  return serialized === undefined
    ? undefined
    : (JSON.parse(serialized) as unknown);
}

/** Converts BigInt values to decimal strings before JSON serialization. */
@Injectable()
export class BigIntJsonInterceptor implements NestInterceptor {
  /** Applies JSON-safe conversion to a controller result. */
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(map(toJsonSafe));
  }
}
