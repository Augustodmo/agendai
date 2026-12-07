import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { hash, verify } from '@node-rs/argon2';
import { DataSource, type EntityManager } from 'typeorm';
import type { AccessTokenPayload } from '../../common/auth.js';
import { AppError } from '../../common/errors.js';
import { RESERVED_SLUGS, slugify } from '../../common/slug.js';
import { ENV, type Env } from '../../config/env.js';
import { Organization, User } from '../../database/entities.js';
import type { LoginDto, SessionResponse, SignupDto } from './auth.dto.js';
import { RefreshTokensService } from './refresh-tokens.service.js';

export interface Session {
  response: SessionResponse;
  refreshToken: string;
}

/**
 * Hash of a random password, compared against when the e-mail does not
 * exist, so "unknown e-mail" and "wrong password" take the same time.
 */
const DUMMY_HASH = await hash('timing-attack-protection');

@Injectable()
export class AuthService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(ENV) private readonly env: Env,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokensService,
  ) {}

  async signup(dto: SignupDto): Promise<Session> {
    const user = await this.dataSource.transaction(async (manager) => {
      const exists = await manager.existsBy(User, { email: dto.email });
      if (exists) throw AppError.conflict('email_taken', 'Já existe uma conta com este e-mail.');

      const organization = await manager.save(
        manager.create(Organization, {
          name: dto.businessName,
          slug: await this.availableSlug(manager, dto.businessName),
        }),
      );

      return manager.save(
        manager.create(User, {
          organizationId: organization.id,
          name: dto.name,
          email: dto.email,
          passwordHash: await hash(dto.password),
          role: 'owner',
        }),
      );
    });

    return this.startSession(user.id);
  }

  private async availableSlug(manager: EntityManager, name: string): Promise<string> {
    const base = slugify(name) || 'meu-negocio';
    for (let attempt = 1; ; attempt++) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      if (RESERVED_SLUGS.has(slug)) continue;
      if (!(await manager.existsBy(Organization, { slug }))) return slug;
    }
  }

  async login(dto: LoginDto): Promise<Session> {
    const user = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email })
      .getOne();

    const valid = await verify(user?.passwordHash ?? DUMMY_HASH, dto.password);
    if (!user || !valid) {
      throw AppError.unauthorized('invalid_credentials', 'E-mail ou senha incorretos.');
    }

    return this.startSession(user.id);
  }

  async refresh(refreshToken: string): Promise<Session> {
    const rotated = await this.refreshTokens.rotate(refreshToken);
    return this.buildSession(rotated.userId, rotated.token);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokens.revokeFamily(refreshToken);
  }

  async me(userId: string): Promise<SessionResponse['user'] & { organization: Organization }> {
    const user = await this.dataSource.getRepository(User).findOne({
      where: { id: userId },
      relations: { organization: true },
    });
    if (!user) throw AppError.unauthorized('invalid_token', 'Usuário não encontrado.');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      organization: user.organization,
    };
  }

  private async startSession(userId: string): Promise<Session> {
    return this.buildSession(userId, await this.refreshTokens.issue(userId));
  }

  private async buildSession(userId: string, refreshToken: string): Promise<Session> {
    const user = await this.dataSource.getRepository(User).findOne({
      where: { id: userId },
      relations: { organization: true },
    });
    if (!user) throw AppError.unauthorized('invalid_token', 'Usuário não encontrado.');

    const payload: AccessTokenPayload = {
      sub: user.id,
      org: user.organizationId,
      role: user.role,
    };

    return {
      refreshToken,
      response: {
        accessToken: await this.jwt.signAsync(payload),
        expiresIn: this.env.ACCESS_TOKEN_TTL_SECONDS,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          slug: user.organization.slug,
        },
      },
    };
  }
}
