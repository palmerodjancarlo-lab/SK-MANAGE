import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { ApiErrorBody } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import type { Response } from 'express';
import { ZodError } from 'zod';

type ErrorItem = NonNullable<ApiErrorBody['errors']>[number];

export function zodIssues(error: ZodError): ErrorItem[] {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

/**
 * Every error leaves the API as `{ statusCode, message, errors? }` (PROJECT_PLAN.md §7).
 * Unexpected errors are logged and answered with a plain 500, never a stack trace.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    response.status(body.statusCode).json(body);
  }

  toBody(exception: unknown): ApiErrorBody {
    if (exception instanceof ZodError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: MESSAGES.common.validationFailed,
        errors: zodIssues(exception),
      };
    }

    if (exception instanceof ThrottlerException) {
      return { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: MESSAGES.common.rateLimited };
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') return { statusCode, message: res };

      const { message, errors } = res as { message?: unknown; errors?: ErrorItem[] };
      const text = Array.isArray(message)
        ? String(message[0] ?? exception.message)
        : typeof message === 'string'
          ? message
          : exception.message;
      return errors ? { statusCode, message: text, errors } : { statusCode, message: text };
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: MESSAGES.common.serverError };
  }
}
