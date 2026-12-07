import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { addDays, dayIn, startOfWeek } from '../../common/dates.js';
import { Organization } from '../../database/entities.js';
import { localTime } from '../availability/slots.js';

interface Totals {
  booked_minutes: number;
  revenue_cents: number;
  appointments: number;
}

/** Numbers for the dashboard home: how today and this week are going. */
@Injectable()
export class DashboardService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async summary(organizationId: string, date?: string) {
    const organization = await this.dataSource
      .getRepository(Organization)
      .findOneByOrFail({ id: organizationId });
    const tz = organization.timezone;
    const day = date ?? dayIn(tz);

    const dayStart = localTime(day, 0, tz);
    const dayEnd = localTime(addDays(day, 1), 0, tz);
    const weekStart = localTime(startOfWeek(day), 0, tz);
    const weekEnd = localTime(addDays(startOfWeek(day), 7), 0, tz);
    const monthAgo = new Date(dayEnd.getTime() - 30 * 86_400_000);

    const [[today], [week], [workMinutes], [attendance]] = await Promise.all([
      this.dataSource.query(
        `select count(*)::int as appointments,
                coalesce(sum(price_cents), 0)::int as revenue_cents,
                coalesce(sum(extract(epoch from ends_at - starts_at) / 60), 0)::int as booked_minutes
           from appointments
          where organization_id = $1 and starts_at >= $2 and starts_at < $3
            and status not in ('canceled', 'no_show')`,
        [organizationId, dayStart, dayEnd],
      ) as Promise<Totals[]>,
      this.dataSource.query(
        `select count(*)::int as appointments,
                coalesce(sum(price_cents), 0)::int as revenue_cents,
                coalesce(sum(extract(epoch from ends_at - starts_at) / 60), 0)::int as booked_minutes
           from appointments
          where organization_id = $1 and starts_at >= $2 and starts_at < $3
            and status not in ('canceled', 'no_show')`,
        [organizationId, weekStart, weekEnd],
      ) as Promise<Totals[]>,
      // Each weekday range happens exactly once in a week.
      this.dataSource.query(
        `select coalesce(sum(wh.end_minute - wh.start_minute), 0)::int as minutes
           from working_hours wh
           join professionals p on p.id = wh.professional_id
          where p.organization_id = $1 and p.active`,
        [organizationId],
      ) as Promise<{ minutes: number }[]>,
      this.dataSource.query(
        `select count(*) filter (where status = 'no_show')::int as no_show,
                count(*) filter (where status in ('completed', 'no_show'))::int as finished
           from appointments
          where organization_id = $1 and starts_at >= $2 and starts_at < $3`,
        [organizationId, monthAgo, dayEnd],
      ) as Promise<{ no_show: number; finished: number }[]>,
    ]);

    const capacity = workMinutes?.minutes ?? 0;

    return {
      date: day,
      timezone: tz,
      today: {
        appointments: today?.appointments ?? 0,
        revenueCents: today?.revenue_cents ?? 0,
      },
      week: {
        start: startOfWeek(day),
        appointments: week?.appointments ?? 0,
        revenueCents: week?.revenue_cents ?? 0,
        occupancy: capacity > 0 ? Math.min(1, (week?.booked_minutes ?? 0) / capacity) : 0,
      },
      noShowRate:
        attendance && attendance.finished > 0 ? attendance.no_show / attendance.finished : 0,
    };
  }
}
