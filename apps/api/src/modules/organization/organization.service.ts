import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { hash } from '@node-rs/argon2';
import { DataSource } from 'typeorm';
import { AppError, PG, pgCode } from '../../common/errors.js';
import { RESERVED_SLUGS } from '../../common/slug.js';
import { Organization, User } from '../../database/entities.js';
import type { CreateMemberDto, UpdateOrganizationDto } from './organization.dto.js';

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

@Injectable()
export class OrganizationService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async get(organizationId: string): Promise<Organization> {
    const organization = await this.dataSource
      .getRepository(Organization)
      .findOneBy({ id: organizationId });
    if (!organization) throw AppError.notFound('Negócio');
    return organization;
  }

  async update(organizationId: string, dto: UpdateOrganizationDto): Promise<Organization> {
    if (dto.slug && RESERVED_SLUGS.has(dto.slug)) {
      throw AppError.badRequest('slug_reserved', 'Este endereço é reservado. Escolha outro.');
    }
    if (dto.timezone && !isValidTimezone(dto.timezone)) {
      throw AppError.badRequest('invalid_timezone', 'Fuso horário inválido.');
    }

    try {
      await this.dataSource.getRepository(Organization).update({ id: organizationId }, dto);
    } catch (error) {
      if (pgCode(error) === PG.UNIQUE_VIOLATION) {
        throw AppError.conflict('slug_taken', 'Este endereço já está em uso.');
      }
      throw error;
    }
    return this.get(organizationId);
  }

  listMembers(organizationId: string) {
    return this.dataSource.getRepository(User).find({
      where: { organizationId },
      order: { createdAt: 'ASC' },
    });
  }

  async addMember(organizationId: string, dto: CreateMemberDto) {
    const users = this.dataSource.getRepository(User);
    if (await users.existsBy({ email: dto.email })) {
      throw AppError.conflict('email_taken', 'Já existe um usuário com este e-mail.');
    }

    const { passwordHash: _, ...member } = await users.save(
      users.create({
        organizationId,
        name: dto.name,
        email: dto.email,
        role: dto.role,
        passwordHash: await hash(dto.password),
      }),
    );
    return member;
  }
}
