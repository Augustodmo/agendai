import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In } from 'typeorm';
import { AppError } from '../../common/errors.js';
import { Professional, Service, TimeOff, WorkingHours } from '../../database/entities.js';
import type {
  CreateProfessionalDto,
  CreateServiceDto,
  CreateTimeOffDto,
  UpdateProfessionalDto,
  UpdateServiceDto,
  WorkingHoursDto,
} from './catalog.dto.js';

export function presentProfessional(professional: Professional) {
  return {
    id: professional.id,
    name: professional.name,
    bio: professional.bio,
    color: professional.color,
    active: professional.active,
    serviceIds: (professional.services ?? []).map((service) => service.id),
    workingHours: (professional.workingHours ?? [])
      .map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute }))
      .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute),
  };
}

/** Rejects ranges that end before they start or overlap another range on the same day. */
export function assertValidWorkingHours(hours: WorkingHoursDto[]) {
  const sorted = [...hours].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i] as WorkingHoursDto;
    if (current.startMinute >= current.endMinute) {
      throw AppError.badRequest(
        'invalid_working_hours',
        'O horário final deve ser depois do inicial.',
      );
    }
    const previous = sorted[i - 1];
    if (
      previous &&
      previous.weekday === current.weekday &&
      previous.endMinute > current.startMinute
    ) {
      throw AppError.badRequest(
        'overlapping_working_hours',
        'Há horários sobrepostos no mesmo dia.',
      );
    }
  }
}

/** Services and professionals: what the business offers and who does it. */
@Injectable()
export class CatalogService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // --- Services -------------------------------------------------------------

  listServices(organizationId: string) {
    return this.dataSource.getRepository(Service).find({
      where: { organizationId },
      order: { active: 'DESC', name: 'ASC' },
    });
  }

  createService(organizationId: string, dto: CreateServiceDto) {
    const repo = this.dataSource.getRepository(Service);
    return repo.save(repo.create({ ...dto, organizationId }));
  }

  async updateService(organizationId: string, id: string, dto: UpdateServiceDto) {
    const repo = this.dataSource.getRepository(Service);
    const service = await repo.findOneBy({ id, organizationId });
    if (!service) throw AppError.notFound('Serviço');
    return repo.save(repo.merge(service, dto));
  }

  /** Archives instead of deleting: past appointments still point to the service. */
  async archiveService(organizationId: string, id: string) {
    return this.updateService(organizationId, id, { active: false });
  }

  // --- Professionals --------------------------------------------------------

  async listProfessionals(organizationId: string) {
    const professionals = await this.dataSource.getRepository(Professional).find({
      where: { organizationId },
      relations: { services: true, workingHours: true },
      order: { active: 'DESC', name: 'ASC' },
    });
    return professionals.map(presentProfessional);
  }

  private async findProfessional(manager: EntityManager, organizationId: string, id: string) {
    const professional = await manager.getRepository(Professional).findOne({
      where: { id, organizationId },
      relations: { services: true, workingHours: true },
    });
    if (!professional) throw AppError.notFound('Profissional');
    return professional;
  }

  private async servicesOf(manager: EntityManager, organizationId: string, ids: string[]) {
    if (ids.length === 0) return [];
    const services = await manager.getRepository(Service).findBy({ id: In(ids), organizationId });
    if (services.length !== new Set(ids).size) {
      throw AppError.badRequest('invalid_services', 'Algum serviço informado não existe.');
    }
    return services;
  }

  async createProfessional(organizationId: string, dto: CreateProfessionalDto) {
    if (dto.workingHours) assertValidWorkingHours(dto.workingHours);

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Professional);
      const professional = await repo.save(
        repo.create({
          organizationId,
          name: dto.name,
          bio: dto.bio ?? null,
          color: dto.color,
          services: await this.servicesOf(manager, organizationId, dto.serviceIds ?? []),
          workingHours: (dto.workingHours ?? []).map((hours) =>
            manager.create(WorkingHours, hours),
          ),
        }),
      );
      return presentProfessional(
        await this.findProfessional(manager, organizationId, professional.id),
      );
    });
  }

  async updateProfessional(organizationId: string, id: string, dto: UpdateProfessionalDto) {
    if (dto.workingHours) assertValidWorkingHours(dto.workingHours);

    return this.dataSource.transaction(async (manager) => {
      const professional = await this.findProfessional(manager, organizationId, id);
      const { serviceIds, workingHours, ...fields } = dto;

      Object.assign(professional, fields);
      if (serviceIds) {
        professional.services = await this.servicesOf(manager, organizationId, serviceIds);
      }
      if (workingHours) {
        // Replace the whole week: simpler for the UI than diffing ranges.
        await manager.delete(WorkingHours, { professionalId: id });
        professional.workingHours = workingHours.map((hours) =>
          manager.create(WorkingHours, { ...hours, professionalId: id }),
        );
      }

      await manager.save(professional);
      return presentProfessional(await this.findProfessional(manager, organizationId, id));
    });
  }

  async archiveProfessional(organizationId: string, id: string) {
    return this.updateProfessional(organizationId, id, { active: false } as UpdateProfessionalDto);
  }

  // --- Time off -------------------------------------------------------------

  async listTimeOff(organizationId: string, professionalId: string) {
    await this.findProfessional(this.dataSource.manager, organizationId, professionalId);
    return this.dataSource.getRepository(TimeOff).find({
      where: { professionalId },
      order: { startsAt: 'ASC' },
    });
  }

  async addTimeOff(organizationId: string, professionalId: string, dto: CreateTimeOffDto) {
    await this.findProfessional(this.dataSource.manager, organizationId, professionalId);
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (startsAt >= endsAt) {
      throw AppError.badRequest('invalid_period', 'O fim deve ser depois do início.');
    }
    const repo = this.dataSource.getRepository(TimeOff);
    return repo.save(repo.create({ professionalId, startsAt, endsAt, reason: dto.reason ?? null }));
  }

  async removeTimeOff(organizationId: string, professionalId: string, id: string) {
    await this.findProfessional(this.dataSource.manager, organizationId, professionalId);
    const result = await this.dataSource.getRepository(TimeOff).delete({ id, professionalId });
    if (!result.affected) throw AppError.notFound('Folga');
  }
}
