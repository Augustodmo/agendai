import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AppError } from '../../common/errors.js';
import { Appointment, Organization } from '../../database/entities.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  type CreateAppointmentDto,
  canChangeStatus,
  type ListAppointmentsQuery,
  presentAppointment,
  type UpdateStatusDto,
} from './appointments.dto.js';
import { BookingService } from './booking.service.js';

const MAX_RANGE_DAYS = 62;

/** Appointments as seen by the business, in the dashboard. */
@Injectable()
export class AppointmentsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly booking: BookingService,
    private readonly availability: AvailabilityService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(organizationId: string, query: ListAppointmentsQuery) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (from >= to || to.getTime() - from.getTime() > MAX_RANGE_DAYS * 86_400_000) {
      throw AppError.badRequest('invalid_range', `Use um intervalo de até ${MAX_RANGE_DAYS} dias.`);
    }

    const appointments = await this.dataSource
      .getRepository(Appointment)
      .createQueryBuilder('appointment')
      .innerJoinAndSelect('appointment.professional', 'professional')
      .innerJoinAndSelect('appointment.service', 'service')
      .innerJoinAndSelect('appointment.customer', 'customer')
      .where('appointment.organizationId = :organizationId', { organizationId })
      .andWhere('appointment.startsAt < :to and appointment.endsAt > :from', { from, to })
      .andWhere(query.professionalId ? 'appointment.professionalId = :professionalId' : '1=1', {
        professionalId: query.professionalId,
      })
      .orderBy('appointment.startsAt', 'ASC')
      .getMany();

    return appointments.map(presentAppointment);
  }

  async get(organizationId: string, id: string) {
    const appointment = await this.dataSource.getRepository(Appointment).findOne({
      where: { id, organizationId },
      relations: { professional: true, service: true, customer: true },
    });
    if (!appointment) throw AppError.notFound('Agendamento');
    return presentAppointment(appointment);
  }

  /**
   * Bookings made by the business itself (phone, walk-in). Working hours are
   * not enforced here, the staff knows what they are doing, but overlapping
   * appointments are still impossible.
   */
  async create(organizationId: string, dto: CreateAppointmentDto) {
    const organization = await this.dataSource
      .getRepository(Organization)
      .findOneByOrFail({ id: organizationId });
    const service = await this.availability.findService(
      this.dataSource.manager,
      organizationId,
      dto.serviceId,
    );

    const appointment = await this.booking.book({
      organization,
      service,
      professionalId: dto.professionalId,
      startsAt: new Date(dto.startsAt),
      customer: dto.customer,
      notes: dto.notes,
      source: 'dashboard',
    });

    await this.notifications.sendConfirmation(appointment.id);
    return this.get(organizationId, appointment.id);
  }

  async updateStatus(organizationId: string, id: string, dto: UpdateStatusDto) {
    await this.dataSource.transaction(async (manager) => {
      const appointment = await manager.findOne(Appointment, {
        where: { id, organizationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!appointment) throw AppError.notFound('Agendamento');

      if (!canChangeStatus(appointment.status, dto.status)) {
        throw AppError.conflict(
          'invalid_status_change',
          `Não é possível mudar de "${appointment.status}" para "${dto.status}".`,
        );
      }

      await manager.update(
        Appointment,
        { id },
        {
          status: dto.status,
          canceledAt: dto.status === 'canceled' ? new Date() : appointment.canceledAt,
        },
      );
    });

    return this.get(organizationId, id);
  }
}
