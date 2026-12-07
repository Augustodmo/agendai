import { randomBytes } from 'node:crypto';
import { phone as phones } from '@augustodmo/br-validators';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { AppError, PG, pgCode } from '../../common/errors.js';
import {
  Appointment,
  type AppointmentSource,
  Customer,
  type Organization,
  Professional,
  type Service,
} from '../../database/entities.js';

export interface CustomerInput {
  name: string;
  phone: string;
  email?: string | null;
}

export interface BookingInput {
  organization: Organization;
  service: Service;
  professionalId: string;
  startsAt: Date;
  customer: CustomerInput;
  notes?: string | null;
  source: AppointmentSource;
}

export function normalizePhone(value: string): string {
  const e164 = phones.toE164(value);
  if (!e164) throw AppError.badRequest('invalid_phone', 'Informe um celular válido com DDD.');
  return e164;
}

/** Creates appointments. Shared by the public booking page and the dashboard. */
@Injectable()
export class BookingService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Same phone in the same business = same customer. Name and e-mail are refreshed. */
  async upsertCustomer(manager: EntityManager, organizationId: string, input: CustomerInput) {
    const phone = normalizePhone(input.phone);
    await manager
      .createQueryBuilder()
      .insert()
      .into(Customer)
      .values({ organizationId, phone, name: input.name, email: input.email ?? null })
      .orUpdate(['name', 'email'], ['organization_id', 'phone'])
      .execute();

    return manager.getRepository(Customer).findOneByOrFail({ organizationId, phone });
  }

  /**
   * The availability check done before calling this is only a courtesy: two
   * customers can see the same free slot. What actually prevents the double
   * booking is the appointments_no_overlap exclusion constraint, whose
   * violation is turned into a friendly 409 here.
   */
  async book(input: BookingInput): Promise<Appointment & { publicToken: string }> {
    const professional = await this.dataSource.getRepository(Professional).findOne({
      where: { id: input.professionalId, organizationId: input.organization.id },
      relations: { services: true },
    });
    if (!professional) throw AppError.notFound('Profissional');
    if (!professional.services.some((service) => service.id === input.service.id)) {
      throw AppError.badRequest(
        'service_not_offered',
        'Este profissional não realiza o serviço escolhido.',
      );
    }

    const publicToken = randomBytes(24).toString('base64url');

    try {
      return await this.dataSource.transaction(async (manager) => {
        const customer = await this.upsertCustomer(manager, input.organization.id, input.customer);
        const appointment = await manager.save(
          manager.create(Appointment, {
            organizationId: input.organization.id,
            professionalId: professional.id,
            serviceId: input.service.id,
            customerId: customer.id,
            startsAt: input.startsAt,
            endsAt: new Date(input.startsAt.getTime() + input.service.durationMinutes * 60_000),
            priceCents: input.service.priceCents,
            notes: input.notes ?? null,
            source: input.source,
            publicToken,
          }),
        );
        return { ...appointment, publicToken };
      });
    } catch (error) {
      if (pgCode(error) === PG.EXCLUSION_VIOLATION) {
        throw AppError.conflict(
          'slot_unavailable',
          'Esse horário acabou de ser reservado por outra pessoa. Escolha outro.',
        );
      }
      throw error;
    }
  }
}
