import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { Auth, type AuthContext, Public } from '../../common/auth.js';
import { AppError } from '../../common/errors.js';
import { ENV, type Env } from '../../config/env.js';
import { LoginDto, SignupDto } from './auth.dto.js';
import { AuthService, type Session } from './auth.service.js';

export const REFRESH_COOKIE = 'agendai_rt';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * The refresh token lives in an httpOnly cookie scoped to /api/auth: page
   * scripts cannot read it (XSS) and it is not sent on any other request.
   * The short-lived access token is kept in memory by the web app.
   */
  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.env.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/api/auth',
    };
  }

  private send(res: Response, session: Session) {
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.cookieOptions(),
      maxAge: this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
    return session.response;
  }

  private cookie(req: Request): string {
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (!token) throw AppError.unauthorized('missing_refresh_token', 'Entre novamente.');
    return token;
  }

  @Post('signup')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria a conta do negócio e o usuário dono' })
  async signup(@Body() dto: SignupDto, @Res({ passthrough: true }) res: Response) {
    return this.send(res, await this.auth.signup(dto));
  }

  @Post('login')
  @HttpCode(200)
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.send(res, await this.auth.login(dto));
  }

  @Post('refresh')
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Troca o refresh token (cookie) por um novo par de tokens' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      return this.send(res, await this.auth.refresh(this.cookie(req)));
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(204)
  @Public()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (token) await this.auth.logout(token);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  @Get('me')
  @ApiBearerAuth()
  me(@Auth() auth: AuthContext) {
    return this.auth.me(auth.userId);
  }
}
