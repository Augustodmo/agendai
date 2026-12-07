import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { Role } from '../database/entities.js';
import { AppError } from './errors.js';

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: Role;
}

export interface AccessTokenPayload {
  sub: string;
  org: string;
  role: Role;
}

const IS_PUBLIC = Symbol('isPublic');
const ROLES = Symbol('roles');

/** Route or controller that does not need a logged-in user. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restricts a route to some roles. Without it, any member of the organization can call it. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const Auth = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthContext => {
  const auth = ctx.switchToHttp().getRequest<Request & { auth?: AuthContext }>().auth;
  if (!auth) throw new Error('@Auth() used on a public route');
  return auth;
});

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest<Request & { auth?: AuthContext }>();
    const [scheme, token] = (req.header('authorization') ?? '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw AppError.unauthorized('missing_token', 'Faça login para continuar.');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw AppError.unauthorized('invalid_token', 'Sua sessão expirou. Entre novamente.');
    }

    req.auth = { userId: payload.sub, organizationId: payload.org, role: payload.role };

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (roles && !roles.includes(payload.role)) throw AppError.forbidden();

    return true;
  }
}
