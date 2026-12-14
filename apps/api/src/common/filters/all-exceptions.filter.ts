import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ThrottlerException } from '@nestjs/throttler';
import { ErrorCode } from '@topdim/constants';
import type { ApiErrorBody } from '@topdim/shared-types';
import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppException } from '../exceptions/app.exception';
import { zodIssuesToFields } from '../pipes/zod-validation.pipe';

const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  400: ErrorCode.VALIDATION_FAILED,
  401: ErrorCode.UNAUTHORIZED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  409: ErrorCode.CONFLICT,
  413: ErrorCode.PAYLOAD_TOO_LARGE,
  429: ErrorCode.RATE_LIMITED,
};

/**
 * Converts every error into the uniform `{ error: { code, message, fields?, requestId } }` body.
 * Internal details (stack traces, SQL, Prisma messages) are logged, never returned.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    if (res.headersSent) return;

    const { status, body } = this.toResponse(exception);
    body.error.requestId = typeof req.id === 'string' ? req.id : undefined;

    if (status >= 500) {
      this.logger.error({ err: exception, path: req.url, method: req.method }, 'Unhandled error');
    }
    res.status(status).json(body);
  }

  private toResponse(exception: unknown): { status: number; body: ApiErrorBody } {
    if (exception instanceof AppException) {
      return {
        status: exception.getStatus(),
        body: { error: { code: exception.code, message: exception.message, fields: exception.fields } },
      };
    }
    if (exception instanceof ZodError) {
      return {
        status: 400,
        body: { error: { code: ErrorCode.VALIDATION_FAILED, message: 'Validation failed', fields: zodIssuesToFields(exception) } },
      };
    }
    if (exception instanceof ThrottlerException) {
      return { status: 429, body: { error: { code: ErrorCode.RATE_LIMITED, message: 'Too many requests' } } };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') return { status: 409, body: { error: { code: ErrorCode.CONFLICT, message: 'Already exists' } } };
      if (exception.code === 'P2025') return { status: 404, body: { error: { code: ErrorCode.NOT_FOUND, message: 'Not found' } } };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const message = typeof response === 'string' ? response : ((response as { message?: unknown }).message ?? exception.message);
      return {
        status,
        body: {
          error: {
            code: STATUS_TO_CODE[status] ?? (status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.VALIDATION_FAILED),
            message: Array.isArray(message) ? message.join('; ') : String(message),
          },
        },
      };
    }
    // Multer / body-parser size errors.
    const err = exception as { code?: string; type?: string; status?: number };
    if (err?.code === 'LIMIT_FILE_SIZE' || err?.type === 'entity.too.large') {
      return { status: 413, body: { error: { code: ErrorCode.PAYLOAD_TOO_LARGE, message: 'Payload too large' } } };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { error: { code: ErrorCode.INTERNAL_ERROR, message: 'Internal server error' } },
    };
  }
}
