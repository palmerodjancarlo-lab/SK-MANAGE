import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { ApiItem, HealthStatus } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import { Public } from '../../common/auth/decorators.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const DB_TIMEOUT_MS = 5_000;

/** `GET /api/v1/health`: Render's health check (PROJECT_PLAN.md §10). Public. */
@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Is the API up and can it reach the database?' })
  @ApiOkResponse({ description: 'API and database are up.' })
  @ApiServiceUnavailableResponse({ description: 'The database is not reachable.' })
  async check(): Promise<ApiItem<HealthStatus>> {
    if (!(await this.databaseUp())) {
      throw new ServiceUnavailableException(MESSAGES.common.databaseDown);
    }
    return {
      data: {
        status: 'ok',
        database: 'up',
        uptimeSeconds: Math.round(process.uptime()),
        time: new Date().toISOString(),
      },
    };
  }

  private async databaseUp(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), DB_TIMEOUT_MS);
    });
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
