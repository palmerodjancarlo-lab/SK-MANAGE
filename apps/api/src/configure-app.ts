import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { proxySecretMiddleware } from './common/security/proxy-secret.middleware.js';

export const API_PREFIX = 'api/v1';
export const DOCS_PATH = 'api/docs';

/** Settings shared by the server (main.ts) and the end-to-end tests. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Proxies in front of the API (TRUST_PROXY_HOPS): needed for the real client IP
  // in rate limits, sessions and Audit Logs.
  app.set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));
  app.setGlobalPrefix(API_PREFIX);

  app.use(helmet());
  // Only the web app may call the API (PROJECT_PLAN.md §10); Render's health check is open.
  const proxySecret = config.get('PROXY_SHARED_SECRET', { infer: true });
  if (proxySecret) {
    app.use(proxySecretMiddleware(proxySecret, [`/${API_PREFIX}/health`]));
  } else if (config.get('NODE_ENV', { infer: true }) === 'development') {
    new Logger('Security').warn(
      'PROXY_SHARED_SECRET is not set: the API accepts requests that did not come through the web app.',
    );
  }
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('WEB_URL', { infer: true }),
    credentials: true,
  });
  app.enableShutdownHooks();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('e-SK Manage API')
      .setDescription(
        'REST API of e-SK Manage. Lists are paginated; errors are { statusCode, message, errors? }.',
      )
      .setVersion('1')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup(DOCS_PATH, app, document);
}
