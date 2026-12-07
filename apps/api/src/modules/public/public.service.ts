import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, LessThan, MoreThan } from 'typeorm';
import { addDays, dayIn } from '../../common/dates.js';
import { AppError } from '../../common/errors.js';
import {
  ACTIVE_STATUSES,
  Appointment,
  Organization,
  Professional,
  Service,
} from '../../database/entities.js';
import { BookingService } from '../appointments/booking.service.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { localTime } from '../availability/slots.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toIcs } from './ics.js';
import type { AvailabilityQueryDto, PublicBookingDto } from './public.dto.js';

const HOUR_MS = 60 * 60 * 1000;

/** Everything a customer can do without an account: see, book, cancel. */
@Injectable()
export class PublicService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly availability: AvailabilityService,
    private readonly booking: BookingService,
    private readonly notifications: NotificationsService,
  ) {}

  private async organization(slug: string): Promise<Organization> {
    const organization = await this.dataSource.getRepository(Organization).findOneBy({ slug });
    if (!organization) throw AppError.notFound('Negócio');
    return organization;
  }

  async profile(slug: string) {
    const organization = await this.organization(slug);
    const [services, professionals] = await Promise.all([
      this.dataSource.getRepository(Service).find({
        where: { organizationId: organization.id, active: true },
        order: { name: 'ASC' },
      }),
      this.dataSource.getRepository(Professional).find({
        where: { organizationId: organization.id, active: true },
        relations: { services: true },
        order: { name: 'ASC' },
      }),
    ]);

    return {
      organization: {
        name: organization.name,
        slug: organization.slug,
        phone: organization.phone,
        address: organization.address,
        timezone: organization.timezone,
        bookingWindowDays: organization.bookingWindowDays,
        today: dayIn(organization.timezone),
      },
      services: services.map(({ id, name, description, durationMinutes, priceCents, color }) => ({
        id,
        name,
        description,
        durationMinutes,
        priceCents,
        color,
      })),
      professionals: professionals.map(({ id, name, bio, color, services: offered }) => ({
        id,
        name,
        bio,
        color,
        serviceIds: offered.filter((service) => service.active).map((service) => service.id),
      })),
    };
  }

  async availabilityFor(slug: string, query: AvailabilityQueryDto) {
    const organization = await this.organization(slug);
    const slots = await this.availability.slots(organization, query);
    return { date: query.date, timezone: organization.timezone, slots };
  }

  async book(slug: string, dto: PublicBookingDto) {
    const organization = await this.organization(slug);
    const service = await this.availability.findService(
      this.dataSource.manager,
      organization.id,
      dto.serviceId,
    );

    // Customers can only pick times the availability endpoint would offer.
    const startsAt = new Date(dto.startsAt);
    const date = dayIn(organization.timezone, startsAt);
    const slots = await this.availability.slots(organization, {
      serviceId: service.id,
      date,
      professionalId: dto.professionalId,
    });
    const slot = slots.find((candidate) => candidate.startsAt.getTime() === startsAt.getTime());
    if (!slot) {
      throw AppError.conflict(
        'slot_unavailable',
        'Esse horário não está mais disponível. Escolha outro.',
      );
    }

    const professionalId =
      dto.professionalId ?? (await this.leastBusy(slot.professionalIds, organization, date));

    const appointment = await this.booking.book({
      organization,
      service,
      professionalId,
      startsAt,
      customer: dto.customer,
      notes: dto.notes,
      source: 'online',
    });

    await this.notifications.sendConfirmation(appointment.id);
    return this.view(appointment.publicToken);
  }

  /** "Any professional": spreads the bookings among whoever is free. */
  private async leastBusy(ids: string[], organization: Organization, date: string) {
    const dayStart = localTime(date, 0, organization.timezone);
    const dayEnd = localTime(addDays(date, 1), 0, organization.timezone);

    const counts = await this.dataSource
      .getRepository(Appointment)
      .createQueryBuilder('appointment')
      .select('appointment.professionalId', 'professionalId')
      .addSelect('count(*)::int', 'total')
      .where({
        professionalId: In(ids),
        status: In(ACTIVE_STATUSES),
        startsAt: LessThan(dayEnd),
        endsAt: MoreThan(dayStart),
      })
      .groupBy('appointment.professionalId')
      .getRawMany<{ professionalId: string; total: number }>();

    const load = new Map(counts.map((row) => [row.professionalId, row.total]));
    return [...ids].sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0))[0] as string;
  }

  private async findByToken(token: string) {
    const appointment = await this.dataSource.getRepository(Appointment).findOne({
      where: { publicToken: token },
      relations: { professional: true, service: true, customer: true },
    });
    if (!appointment) throw AppError.notFound('Agendamento');
    const organization = await this.dataSource
      .getRepository(Organization)
      .findOneByOrFail({ id: appointment.organizationId });
    return { appointment, organization };
  }

  private cancelDeadline(appointment: Appointment, organization: Organization): Date {
    return new Date(
      appointment.startsAt.getTime() - organization.cancellationNoticeHours * HOUR_MS,
    );
  }

  async view(token: string) {
    const { appointment, organization } = await this.findByToken(token);
    const deadline = this.cancelDeadline(appointment, organization);

    return {
      token,
      status: appointment.status,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      priceCents: appointment.priceCents,
      service: {
        name: appointment.service.name,
        durationMinutes: appointment.service.durationMinutes,
      },
      professional: { name: appointment.professional.name },
      customer: { name: appointment.customer.name },
      organization: {
        name: organization.name,
        slug: organization.slug,
        address: organization.address,
        phone: organization.phone,
        timezone: organization.timezone,
      },
      cancelDeadline: deadline,
      canCancel: ACTIVE_STATUSES.includes(appointment.status) && new Date() < deadline,
    };
  }

  async cancel(token: string) {
    await this.dataSource.transaction(async (manager) => {
      const appointment = await manager.findOne(Appointment, {
        where: { publicToken: token },
        lock: { mode: 'pessimistic_write' },
      });
      if (!appointment) throw AppError.notFound('Agendamento');

      if (!ACTIVE_STATUSES.includes(appointment.status)) {
        throw AppError.conflict('not_cancelable', 'Este agendamento não pode mais ser cancelado.');
      }

      const organization = await manager.findOneByOrFail(Organization, {
        id: appointment.organizationId,
      });
      if (new Date() >= this.cancelDeadline(appointment, organization)) {
        throw AppError.conflict(
          'cancellation_window_closed',
          `O cancelamento online vai até ${organization.cancellationNoticeHours}h antes. Fale com o estabelecimento.`,
        );
      }

      await manager.update(
        Appointment,
        { id: appointment.id },
        { status: 'canceled', canceledAt: new Date() },
      );
    });

    return this.view(token);
  }

  async calendar(token: string): Promise<string> {
    const { appointment, organization } = await this.findByToken(token);
    return toIcs({
      uid: appointment.id,
      title: `${appointment.service.name} · ${organization.name}`,
      description: `Com ${appointment.professional.name}`,
      location: organization.address ?? undefined,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      createdAt: appointment.createdAt,
    });
  }
}
