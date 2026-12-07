import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../../config/env.js';
import { REFRESH_COOKIE, REFRESH_COOKIE_PATH } from './auth.constants.js';

/**
 * The refresh token lives in an httpOnly cookie that scripts cannot read, sent only
 * to /api/v1/auth. SameSite=Lax: the web app calls the API through its own origin
 * (a Next.js rewrite), so the cookie is first-party in every browser.
 */
@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(config: ConfigService<Env, true>) {
    this.options = {
      httpOnly: true,
      secure: config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
    };
  }

  read(req: Request): string | undefined {
    const value = (req.cookies as Record<string, unknown> | undefined)?.[REFRESH_COOKIE];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  set(res: Response, token: string, expires: Date): void {
    res.cookie(REFRESH_COOKIE, token, { ...this.options, expires });
  }

  clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, this.options);
  }
}
