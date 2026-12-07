'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@esk/api-client';
import { MESSAGES } from '@esk/validation';
import {
  useForm,
  type FieldValues,
  type Path,
  type UseFormProps,
  type UseFormReturn,
} from 'react-hook-form';
import type { z } from 'zod';

/**
 * React Hook Form with a shared Zod schema from @esk/validation (PROJECT_PLAN.md §8):
 * the browser checks the same rules, with the same words, as the API.
 */
export function useZodForm<Schema extends z.ZodType<FieldValues, FieldValues>>(
  schema: Schema,
  options: Omit<UseFormProps<z.input<Schema>, unknown, z.output<Schema>>, 'resolver'> = {},
) {
  return useForm<z.input<Schema>, unknown, z.output<Schema>>({
    mode: 'onTouched',
    ...options,
    resolver: zodResolver(schema),
  });
}

/** The sentence to show for any failed request. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return MESSAGES.common.serverError;
}

/**
 * Puts the API's field errors (`errors: [{ path, message }]`) on the matching
 * fields and returns the general message for the form's notice.
 */
export function applyApiErrors<T extends FieldValues>(
  form: UseFormReturn<T, unknown, FieldValues> | UseFormReturn<T>,
  error: unknown,
): string {
  if (error instanceof ApiError && error.errors?.length) {
    const fields = form.getValues() as Record<string, unknown>;
    for (const { path, message } of error.errors) {
      const name = path.split('.')[0];
      if (name && name in fields) form.setError(path as Path<T>, { message });
    }
  }
  return errorMessage(error);
}
