import { BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { MESSAGES, listQuerySchema } from '@esk/validation';
import { ApiExceptionFilter } from './api-exception.filter.js';

describe('ApiExceptionFilter', () => {
  const filter = new ApiExceptionFilter();

  // The 500 case logs on purpose; keep test output clean.
  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() => Logger.overrideLogger(['log', 'warn', 'error']));

  it('maps a ZodError to 400 with field errors', () => {
    const parsed = listQuerySchema.safeParse({ limit: '500' });
    expect(filter.toBody(parsed.error)).toEqual({
      statusCode: 400,
      message: MESSAGES.common.validationFailed,
      errors: [{ path: 'limit', message: MESSAGES.list.limitRange }],
    });
  });

  it('keeps the message of an HttpException', () => {
    expect(filter.toBody(new ForbiddenException(MESSAGES.common.forbidden))).toEqual({
      statusCode: 403,
      message: MESSAGES.common.forbidden,
    });
  });

  it('passes errors through from a validation pipe', () => {
    const errors = [{ path: 'page', message: MESSAGES.list.pageMin }];
    const body = filter.toBody(new BadRequestException({ message: 'x', errors }));
    expect(body).toEqual({ statusCode: 400, message: 'x', errors });
  });

  it('uses the shared rate-limit message', () => {
    expect(filter.toBody(new ThrottlerException())).toEqual({
      statusCode: 429,
      message: MESSAGES.common.rateLimited,
    });
  });

  it('hides unexpected errors behind a plain 500', () => {
    const body = filter.toBody(new Error('relation "users" does not exist'));
    expect(body).toEqual({ statusCode: 500, message: MESSAGES.common.serverError });
  });
});
