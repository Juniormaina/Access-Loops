import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { DomainException } from '../errors/domain.exception.js';

/** Stable client error body using the requested error envelope. */
export interface ApiErrorBody {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly requestId: string;
    readonly details?: unknown;
  };
}

/** Maps known failures and never serializes internal exceptions. */
@Catch()
@Injectable()
export class ApiExceptionFilter implements ExceptionFilter {
  /** Writes a sanitized response. */
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { requestId?: string }>();
    const response = http.getResponse<Response>();
    const mapped = this.mapException(exception);
    const body: ApiErrorBody = {
      error: {
        code: mapped.code,
        message: mapped.message,
        requestId: request.requestId ?? 'unavailable',
        ...(mapped.details ? { details: mapped.details } : {}),
      },
    };
    response.status(mapped.status).json(body);
  }

  /** Maps application and persistence failures to stable public response fields. */
  mapException(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details?: unknown;
  } {
    if (exception instanceof DomainException)
      return {
        status: exception.statusCode,
        code: exception.code,
        message: exception.message,
        ...(exception.details ? { details: exception.details } : {}),
      };
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002')
        return {
          status: 409,
          code: 'CONFLICT',
          message: 'The request conflicts with existing data.',
        };
      if (exception.code === 'P2025')
        return {
          status: 404,
          code: 'NOT_FOUND',
          message: 'The requested resource was not found.',
        };
      if (exception.code === 'P2034')
        return {
          status: 409,
          code: 'RETRYABLE_CONFLICT',
          message: 'The operation conflicted. Retry the request.',
        };
    }
    const sqlState = this.sqlState(exception);
    if (sqlState === '23P01')
      return {
        status: 409,
        code: 'LOAN_CONFLICT',
        message: 'The device is not available for that period.',
      };
    if (sqlState === '42501')
      return {
        status: 404,
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
      };
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === 408) {
        return {
          status,
          code: 'REQUEST_TIMEOUT',
          message: 'The request timed out.',
        };
      }
      const validation = this.validationFields(exception.getResponse());
      if (validation) {
        return {
          status,
          code: 'VALIDATION_ERROR',
          message: 'The request contains invalid fields.',
          details: { fields: validation },
        };
      }
      return {
        status,
        code: status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR',
        message:
          status >= 500
            ? 'An unexpected error occurred.'
            : 'The request could not be processed.',
      };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    };
  }

  private validationFields(
    response: string | object,
  ): Array<{ field: string; constraints: string[] }> | undefined {
    if (
      typeof response !== 'object' ||
      response === null ||
      !('code' in response) ||
      response.code !== 'VALIDATION_ERROR' ||
      !('fields' in response) ||
      !Array.isArray(response.fields)
    ) {
      return undefined;
    }
    return response.fields.slice(0, 10).flatMap((field: unknown) => {
      if (
        typeof field !== 'object' ||
        field === null ||
        !('field' in field) ||
        typeof field.field !== 'string' ||
        !('constraints' in field) ||
        !Array.isArray(field.constraints)
      ) {
        return [];
      }
      return [
        {
          field: field.field.slice(0, 64),
          constraints: field.constraints
            .filter(
              (constraint: unknown): constraint is string =>
                typeof constraint === 'string',
            )
            .slice(0, 5),
        },
      ];
    });
  }

  private sqlState(exception: unknown): string | undefined {
    if (
      typeof exception !== 'object' ||
      exception === null ||
      !('meta' in exception)
    )
      return undefined;
    const meta = exception.meta;
    if (typeof meta !== 'object' || meta === null || !('code' in meta))
      return undefined;
    return typeof meta.code === 'string' ? meta.code : undefined;
  }
}
