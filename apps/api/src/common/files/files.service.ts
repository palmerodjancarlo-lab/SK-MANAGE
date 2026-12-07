import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { FileVisibility, Prisma } from '@esk/db';
import { PrismaService } from '../../prisma/prisma.service.js';

type Db = Pick<Prisma.TransactionClient, 'storedFile'>;

export interface NewFile {
  barangayId: string | null;
  purpose: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
  visibility: FileVisibility;
  createdById: string | null;
}

/**
 * Where uploads are kept. Phase 2 keeps small files (seals, proofs) in the
 * database; moving to object storage later changes only this class.
 */
@Injectable()
export class FilesService {
  constructor(private readonly prisma: PrismaService) {}

  async save(file: NewFile, db: Db = this.prisma): Promise<{ id: string }> {
    return db.storedFile.create({
      data: {
        ...file,
        bytes: new Uint8Array(file.bytes),
        sizeBytes: file.bytes.length,
        sha256: createHash('sha256').update(file.bytes).digest('hex'),
      },
      select: { id: true },
    });
  }

  find(id: string) {
    return this.prisma.storedFile.findUnique({ where: { id } });
  }

  async remove(id: string, db: Db = this.prisma): Promise<void> {
    await db.storedFile.deleteMany({ where: { id } });
  }
}
