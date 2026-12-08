import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages.js';
import { PROOF_LIMIT, uploadProblem } from './uploads.js';

describe('uploadProblem', () => {
  it('accepts a PDF or photo within the limit', () => {
    expect(uploadProblem({ size: 1000, type: 'application/pdf' }, PROOF_LIMIT)).toBeNull();
    expect(uploadProblem({ size: 1000, type: 'image/jpeg' }, PROOF_LIMIT)).toBeNull();
  });
  it('refuses a missing, large or other file in plain words', () => {
    expect(uploadProblem(null, PROOF_LIMIT)).toBe(MESSAGES.files.missing);
    expect(uploadProblem({ size: 6 * 1024 * 1024, type: 'application/pdf' }, PROOF_LIMIT)).toBe(
      MESSAGES.files.tooLarge('5 MB'),
    );
    expect(uploadProblem({ size: 10, type: 'application/msword' }, PROOF_LIMIT)).toBe(
      MESSAGES.files.wrongType('PDF, PNG, JPEG or WebP'),
    );
  });
});
