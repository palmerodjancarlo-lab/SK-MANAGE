import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient, prismaClientOptions } from '@esk/db';
import { type Env } from '../config/env.js';

/** The database client. Connects lazily on the first query. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    super(prismaClientOptions({ connectionString: config.get('DATABASE_URL', { infer: true }) }));
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
