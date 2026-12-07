import { createHmac, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';

/**
 * The API's two secrets. Production refuses to start without them (env.ts). In
 * development and tests a missing secret is replaced by a random one for this run,
 * so sessions end whenever the API restarts.
 */
@Injectable()
export class SecretsService {
  private readonly logger = new Logger('SecretsService');
  readonly jwtSecret: string;
  private readonly hashKey: string;

  constructor(config: ConfigService<Env, true>) {
    this.jwtSecret = this.orRandom(config.get('JWT_SECRET', { infer: true }), 'JWT_SECRET');
    this.hashKey = this.orRandom(
      config.get('JWT_REFRESH_SECRET', { infer: true }),
      'JWT_REFRESH_SECRET',
    );
  }

  /** Keyed hash for refresh tokens, one-time codes and invite links. Never reversible. */
  hash(value: string): string {
    return createHmac('sha256', this.hashKey).update(value).digest('base64url');
  }

  private orRandom(value: string | undefined, name: string): string {
    if (value) return value;
    if (process.env.NODE_ENV !== 'test') {
      this.logger.warn(
        `${name} is not set: using a random one, so sign-ins end when the API restarts.`,
      );
    }
    return randomBytes(48).toString('base64url');
  }
}
