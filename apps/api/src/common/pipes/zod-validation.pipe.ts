import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { MESSAGES } from '@esk/validation';
import type { z } from 'zod';
import { zodIssues } from '../filters/api-exception.filter.js';

/**
 * Validates a body, query or params with a shared schema from @esk/validation:
 * `@Query(new ZodValidationPipe(listQuerySchema)) query: ListQuery`.
 * Returns the parsed value, so defaults and coercion apply.
 */
@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: MESSAGES.common.validationFailed,
        errors: zodIssues(result.error),
      });
    }
    return result.data;
  }
}
