import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { API_PREFIX, DOCS_PATH, configureApp } from './configure-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
configureApp(app);

const port = app.get<ConfigService<Env, true>>(ConfigService).get('PORT', { infer: true });
await app.listen(port, '0.0.0.0');

const base = `http://localhost:${port}`;
console.warn(`e-SK Manage API on ${base}/${API_PREFIX} · docs ${base}/${DOCS_PATH}`);
