import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export interface CreatePrismaClientOptions {
  /** Pooled connection string (Neon `-pooler` host). */
  connectionString: string;
  log?: Array<'query' | 'info' | 'warn' | 'error'>;
}

/**
 * Constructor options for PrismaClient over the `pg` driver adapter (Prisma 7).
 * Use it when extending PrismaClient, e.g. the API's PrismaService.
 */
export function prismaClientOptions({
  connectionString,
  log = ['warn', 'error'],
}: CreatePrismaClientOptions) {
  return { adapter: new PrismaPg({ connectionString }), log };
}

/** Creates a Prisma client, e.g. for seeds and scripts. */
export function createPrismaClient(options: CreatePrismaClientOptions): PrismaClient {
  return new PrismaClient(prismaClientOptions(options));
}
