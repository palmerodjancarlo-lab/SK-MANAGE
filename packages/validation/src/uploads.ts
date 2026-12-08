import { MESSAGES } from './messages.js';

/**
 * Upload limits shared by the API (which checks the file's first bytes) and the web
 * app (which checks before sending, so nobody waits for a 5 MB upload to be refused).
 */
export interface UploadLimit {
  /** MIME types; the API checks the real type from the file's first bytes. */
  types: readonly string[];
  maxBytes: number;
  /** For messages and hints, e.g. "PNG, JPEG or WebP". */
  typesLabel: string;
  sizeLabel: string;
}

export const SEAL_LIMIT: UploadLimit = {
  types: ['image/png', 'image/jpeg', 'image/webp'],
  maxBytes: 512 * 1024,
  typesLabel: 'PNG, JPEG or WebP',
  sizeLabel: '512 KB',
};

export const PROOF_LIMIT: UploadLimit = {
  types: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'],
  maxBytes: 5 * 1024 * 1024,
  typesLabel: 'PDF, PNG, JPEG or WebP',
  sizeLabel: '5 MB',
};

/** The refusal for a chosen file, or null when it may be sent. Browser-side check only. */
export function uploadProblem(
  file: Pick<File, 'size' | 'type'> | null | undefined,
  limit: UploadLimit,
  missing: string = MESSAGES.files.missing,
): string | null {
  if (!file || file.size === 0) return missing;
  if (file.size > limit.maxBytes) return MESSAGES.files.tooLarge(limit.sizeLabel);
  if (file.type && !limit.types.includes(file.type)) {
    return MESSAGES.files.wrongType(limit.typesLabel);
  }
  return null;
}
