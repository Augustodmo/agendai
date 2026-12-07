import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { ENV, type Env } from '../../config/env.js';
import { Appointment, Organization } from '../../database/entities.js';
import { MailService } from './mail.service.js';
import { type BookingDetails, confirmationMail, reminderMail } from './templates.js';

const HOUR_MS = 60 * 60 * 1000;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(ENV) private readonly env: Env,
    private readonly mail: MailService,
  ) {}

  private async details(appointmentIds: string[]): Promise<BookingDetails[]> {
    if (appointmentIds.length === 0) return [];

    const appointments = await this.dataSource
      .getRepository(Appointment)
      .createQueryBuilder('appointment')
      .addSelect('appointment.publicToken')
      .innerJoinAndSelect('appointment.customer', 'customer')
      .innerJoinAndSelect('appointment.service', 'service')
      .innerJoinAndSelect('appointment.professional', 'professional')
      .where({ id: In(appointmentIds) })
      .getMany();

    const organizations = await this.dataSource.getRepository(Organization).findBy({
      id: In([...new Set(appointments.map((appointment) => appointment.organizationId))]),
    });
    const byId = new Map(organizations.map((organization) => [organization.id, organization]));

    return appointments
      .filter((appointment) => appointment.customer.email)
      .map((appointment) => {
        const organization = byId.get(appointment.organizationId) as Organization;
        return {
          customerName: appointment.customer.name,
          customerEmail: appointment.customer.email as string,
          businessName: organization.name,
          businessAddress: organization.address,
          timezone: organization.timezone,
          serviceName: appointment.service.name,
          professionalName: appointment.professional.name,
          startsAt: appointment.startsAt,
          priceCents: appointment.priceCents,
          manageUrl: `${this.env.WEB_URL}/agendamento/${appointment.publicToken}`,
        };
      });
  }

  async sendConfirmation(appointmentId: string): Promise<void> {
    for (const details of await this.details([appointmentId])) {
      await this.mail.send(confirmationMail(details));
    }
  }

  @Cron(CronExpression.EVERY_5_MINUTES, { name: 'reminders' })
  async onSchedule() {
    if (!this.env.REMINDERS_ENABLED) return;
    await this.sendDueReminders();
  }

  /**
   * Reminds customers of appointments in the next 24 hours.
   *
   * Rows are claimed with UPDATE ... FOR UPDATE SKIP LOCKED before the
   * e-mails go out, so two API instances running the cron at the same time
   * never remind the same customer twice.
   */
  async sendDueReminders(now = new Date()): Promise<number> {
    const [claimed] = (await this.dataSource.query(
      `update appointments
          set reminder_sent_at = $1
        where id in (
          select id from appointments
           where reminder_sent_at is null
             and status in ('scheduled', 'confirmed')
             and starts_at > $1
             and starts_at <= $2
           order by starts_at
           limit 200
           for update skip locked
        )
        returning id`,
      [now, new Date(now.getTime() + 24 * HOUR_MS)],
    )) as [{ id: string }[], number];

    const details = await this.details(claimed.map((row) => row.id));
    for (const item of details) await this.mail.send(reminderMail(item));

    if (claimed.length > 0) this.logger.log(`Sent ${details.length} reminder(s)`);
    return claimed.length;
  }
}
