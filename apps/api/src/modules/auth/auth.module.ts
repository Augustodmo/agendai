import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ENV, type Env } from '../../config/env.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RefreshTokensService } from './refresh-tokens.service.js';

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.JWT_SECRET,
        signOptions: { expiresIn: env.ACCESS_TOKEN_TTL_SECONDS, issuer: 'agendai' },
        verifyOptions: { issuer: 'agendai' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokensService],
  exports: [AuthService],
})
export class AuthModule {}
