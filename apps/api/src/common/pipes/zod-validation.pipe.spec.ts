import { BadRequestException } from '@nestjs/common';
import { listQuerySchema } from '@esk/validation';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(listQuerySchema);

  it('returns the parsed value with defaults', () => {
    expect(pipe.transform({ page: '2' })).toEqual({ page: 2, limit: 20, order: 'desc' });
  });

  it('throws a 400 with field errors', () => {
    try {
      pipe.transform({ order: 'sideways' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const res = (error as BadRequestException).getResponse() as { errors: { path: string }[] };
      expect(res.errors[0]?.path).toBe('order');
    }
  });
});
