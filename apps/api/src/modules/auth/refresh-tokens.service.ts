import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { AppError } from '../../common/errors.js';
import { ENV, type Env } from '../../config/env.js';
import { RefreshToken } from '../../database/entities.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Refresh tokens with rotation and reuse detection.
 *
 * Each refresh returns a new token and revokes the old one. If a revoked
 * token is ever presented again, someone is replaying a stolen token (the
 * legitimate client already has the newer one), so the whole family is
 * revoked and both parties are logged out.
 */
@Injectable()
export class RefreshTokensService {
  private readonly logger = new Logger(RefreshTokensService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private get repo() {
    return this.dataSource.getRepository(RefreshToken);
  }

  get ttlMs(): number {
    return this.env.REFRESH_TOKEN_TTL_DAYS * DAY_MS;
  }

  async issue(userId: string, familyId: string = randomUUID()): Promise<string> {
    const token = randomBytes(48).toString('base64url');
    await this.repo.insert({
      userId,
      familyId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + this.ttlMs),
    });
    return token;
  }

  /** @returns the user id and a new token that replaces `token` */
  async rotate(token: string): Promise<{ userId: string; token: string }> {
    const outcome = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RefreshToken);
      const current = await repo.findOne({
        where: { tokenHash: hashToken(token) },
        lock: { mode: 'pessimistic_write' },
      });

      if (!current) return { kind: 'invalid' as const };
      if (current.revokedAt) return { kind: 'reused' as const, token: current };
      if (current.expiresAt <= new Date()) return { kind: 'expired' as const };

      await repo.update({ id: current.id }, { revokedAt: new Date() });

      const next = randomBytes(48).toString('base64url');
      await repo.insert({
        userId: current.userId,
        familyId: current.familyId,
        tokenHash: hashToken(next),
        expiresAt: new Date(Date.now() + this.ttlMs),
      });

      return { kind: 'rotated' as const, userId: current.userId, token: next };
    });

    switch (outcome.kind) {
      case 'rotated':
        return { userId: outcome.userId, token: outcome.token };
      case 'reused':
        // Revoked outside the transaction above: throwing inside it would roll the revocation back.
        await this.repo.update(
          { familyId: outcome.token.familyId, revokedAt: IsNull() },
          { revokedAt: new Date() },
        );
        this.logger.warn(
          { userId: outcome.token.userId, familyId: outcome.token.familyId },
          'Refresh token reuse detected; session family revoked',
        );
        throw AppError.unauthorized(
          'refresh_token_reused',
          'Detectamos um uso suspeito da sua sessão. Entre novamente.',
        );
      case 'expired':
        throw AppError.unauthorized(
          'refresh_token_expired',
          'Sua sessão expirou. Entre novamente.',
        );
      default:
        throw AppError.unauthorized('invalid_refresh_token', 'Sessão inválida. Entre novamente.');
    }
  }

  /** Logout: revokes every token of the session the given token belongs to. */
  async revokeFamily(token: string): Promise<void> {
    const current = await this.repo.findOne({ where: { tokenHash: hashToken(token) } });
    if (!current) return;
    await this.repo.update(
      { familyId: current.familyId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }
}
