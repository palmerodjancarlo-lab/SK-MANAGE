import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SecretsService } from '../../common/security/secrets.service.js';
import { ACCESS_TOKEN_TTL_SECONDS } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CodesService } from './codes.service.js';
import { RefreshCookie } from './refresh-cookie.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [SecretsService],
      useFactory: (secrets: SecretsService) => ({
        secret: secrets.jwtSecret,
        signOptions: {
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          issuer: 'esk-api',
          audience: 'esk-web',
          algorithm: 'HS256',
        },
        verifyOptions: { issuer: 'esk-api', audience: 'esk-web', algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, CodesService, SessionService, RefreshCookie],
  exports: [AuthService, CodesService, SessionService],
})
export class AuthModule {}
