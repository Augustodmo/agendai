import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, LessThan, MoreThan } from 'typeorm';
import { addDays, dayIn, daysBetween } from '../../common/dates.js';
import { AppError } from '../../common/errors.js';
import {
  ACTIVE_STATUSES,
  Appointment,
  type Organization,
  Professional,
  Service,
  TimeOff,
} from '../../database/entities.js';
import { computeSlots, localTime, type Slot } from './slots.js';

export interface AvailabilityQuery {
  serviceId: string;
  date: string;
  professionalId?: string;
}

@Injectable()
export class AvailabilityService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async findService(manager: EntityManager, organizationId: string, serviceId: string) {
    const service = await manager
      .getRepository(Service)
      .findOneBy({ id: serviceId, organizationId, active: true });
    if (!service) throw AppError.notFound('Serviço');
    return service;
  }

  /**
   * Free slots for a service on one day. Loads working hours, appointments
   * and time off for every professional who offers the service, and leaves
   * the actual math to computeSlots().
   */
  async slots(
    organization: Organization,
    query: AvailabilityQuery,
    manager: EntityManager = this.dataSource.manager,
    now = new Date(),
  ): Promise<Slot[]> {
    const today = dayIn(organization.timezone, now);
    const offset = daysBetween(today, query.date);
    if (offset < 0 || offset > organization.bookingWindowDays) return [];

    const service = await this.findService(manager, organization.id, query.serviceId);

    const professionals = await manager
      .getRepository(Professional)
      .createQueryBuilder('professional')
      .innerJoin('professional.services', 'service', 'service.id = :serviceId', {
        serviceId: service.id,
      })
      .leftJoinAndSelect('professional.workingHours', 'hours')
      .where('professional.organizationId = :organizationId', { organizationId: organization.id })
      .andWhere('professional.active = true')
      .andWhere(query.professionalId ? 'professional.id = :professionalId' : '1=1', {
        professionalId: query.professionalId,
      })
      .getMany();

    if (professionals.length === 0) return [];

    const ids = professionals.map((professional) => professional.id);
    const dayStart = localTime(query.date, 0, organization.timezone);
    const dayEnd = localTime(addDays(query.date, 1), 0, organization.timezone);

    const [appointments, timeOff] = await Promise.all([
      manager.getRepository(Appointment).find({
        select: { professionalId: true, startsAt: true, endsAt: true },
        where: {
          professionalId: In(ids),
          status: In(ACTIVE_STATUSES),
          startsAt: LessThan(dayEnd),
          endsAt: MoreThan(dayStart),
        },
      }),
      manager.getRepository(TimeOff).find({
        where: {
          professionalId: In(ids),
          startsAt: LessThan(dayEnd),
          endsAt: MoreThan(dayStart),
        },
      }),
    ]);

    return computeSlots({
      date: query.date,
      timezone: organization.timezone,
      durationMinutes: service.durationMinutes,
      intervalMinutes: organization.slotIntervalMinutes,
      minNoticeMinutes: organization.minNoticeMinutes,
      now,
      professionals: professionals.map((professional) => ({
        id: professional.id,
        workingHours: professional.workingHours,
        busy: [...appointments, ...timeOff]
          .filter((busy) => busy.professionalId === professional.id)
          .map((busy) => ({ start: busy.startsAt, end: busy.endsAt })),
      })),
    });
  }
}
