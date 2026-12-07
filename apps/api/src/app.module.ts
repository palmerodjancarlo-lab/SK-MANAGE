import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './common/audit/audit.module.js';
import { JwtAuthGuard } from './common/auth/jwt-auth.guard.js';
import { PermissionsGuard } from './common/auth/permissions.guard.js';
import { EmailModule } from './common/email/email.module.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { SecurityModule } from './common/security/security.module.js';
import { ROOT_ENV_FILE, validateEnv } from './config/env.js';
import { ArchiveModule } from './modules/archive/archive.module.js';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BarangaysModule } from './modules/barangays/barangays.module.js';
import { CouncilModule } from './modules/council/council.module.js';
import { FilesModule } from './modules/files/files.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ROOT_ENV_FILE,
      validate: validateEnv,
    }),
    // A general per-IP limit; sign-in and code endpoints are stricter (@Throttle).
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    SecurityModule,
    AuditModule,
    EmailModule,
    FilesModule,
    HealthModule,
    AuthModule,
    UsersModule,
    BarangaysModule,
    CouncilModule,
    ArchiveModule,
    AuditLogsModule,
  ],
  providers: [
    // Order matters: rate limit, then who is calling, then what they may do.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
