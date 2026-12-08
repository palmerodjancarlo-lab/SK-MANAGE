import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { MESSAGES, PROOF_LIMIT, SEAL_LIMIT } from '@esk/validation';

/** File types the API accepts, recognised by their first bytes, never by name or browser label. */
const SIGNATURES = {
  png: {
    mime: 'image/png',
    test: (b: Buffer) =>
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  jpeg: {
    mime: 'image/jpeg',
    test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  webp: {
    mime: 'image/webp',
    test: (b: Buffer) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
  pdf: {
    mime: 'application/pdf',
    test: (b: Buffer) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  },
} as const;

export type FileKind = keyof typeof SIGNATURES;

export interface UploadRule {
  kinds: readonly FileKind[];
  maxBytes: number;
  /** For messages, e.g. "PNG, JPEG or WebP". */
  typesLabel: string;
  sizeLabel: string;
}

export const SEAL_UPLOAD: UploadRule = {
  kinds: ['png', 'jpeg', 'webp'],
  maxBytes: SEAL_LIMIT.maxBytes,
  typesLabel: SEAL_LIMIT.typesLabel,
  sizeLabel: SEAL_LIMIT.sizeLabel,
};

export const PROOF_UPLOAD: UploadRule = {
  kinds: ['pdf', 'png', 'jpeg', 'webp'],
  maxBytes: PROOF_LIMIT.maxBytes,
  typesLabel: PROOF_LIMIT.typesLabel,
  sizeLabel: PROOF_LIMIT.sizeLabel,
};

/** Hard cap for multer, above every rule, so our own size message is the one shown. */
export const MULTER_LIMITS = { fileSize: 6 * 1024 * 1024, files: 1, fields: 20 };

/** Checks an upload and returns its real MIME type. */
export function checkUpload(
  file: Express.Multer.File | undefined,
  rule: UploadRule,
  missing: string = MESSAGES.files.missing,
) {
  if (!file || file.size === 0) throw new BadRequestException(missing);
  if (file.size > rule.maxBytes)
    throw new PayloadTooLargeException(MESSAGES.files.tooLarge(rule.sizeLabel));
  const kind = rule.kinds.find((k) => SIGNATURES[k].test(file.buffer));
  if (!kind) throw new BadRequestException(MESSAGES.files.wrongType(rule.typesLabel));
  return SIGNATURES[kind].mime;
}

/** A file name safe to keep and to send back in Content-Disposition. */
export function safeFileName(name: string | undefined, fallback: string): string {
  const cleaned = (name ?? '')
    .replace(/[^\w.\- ]+/g, '_')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}
