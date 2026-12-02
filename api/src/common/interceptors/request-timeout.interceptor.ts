import {
  CallHandler,
  Injectable,
  NestInterceptor,
  RequestTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  catchError,
  throwError,
  timeout,
  TimeoutError,
  type Observable,
} from 'rxjs';

/** Enforces a bounded duration for controller handler execution. */
@Injectable()
export class RequestTimeoutInterceptor implements NestInterceptor {
  /** Reads the validated API request timeout. */
  constructor(private readonly config: ConfigService) {}

  /** Returns a 408 response if the handler exceeds the configured duration. */
  intercept(
    _context: import('@nestjs/common').ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(
      timeout({ first: this.config.getOrThrow<number>('REQUEST_TIMEOUT_MS') }),
      catchError((error: unknown) =>
        throwError(() =>
          error instanceof TimeoutError ? new RequestTimeoutException() : error,
        ),
      ),
    );
  }
}
