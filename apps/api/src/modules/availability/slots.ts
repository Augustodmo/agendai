import { TZDate } from '@date-fns/tz';

export interface Interval {
  start: Date;
  end: Date;
}

export interface DailyHours {
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface ProfessionalSchedule {
  id: string;
  workingHours: DailyHours[];
  /** Appointments and time off that already block this professional. */
  busy: Interval[];
}

export interface SlotQuery {
  /** Local calendar day, YYYY-MM-DD, in `timezone`. */
  date: string;
  timezone: string;
  durationMinutes: number;
  intervalMinutes: number;
  minNoticeMinutes: number;
  now: Date;
  professionals: ProfessionalSchedule[];
}

export interface Slot {
  startsAt: Date;
  endsAt: Date;
  /** Professionals free for the whole slot. */
  professionalIds: string[];
}

const MINUTE_MS = 60_000;

export function parseDay(date: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Invalid date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** The instant at which the wall clock in `timezone` reads `date` + `minutes`. */
export function localTime(date: string, minutes: number, timezone: string): Date {
  const { year, month, day } = parseDay(date);
  return new Date(
    new TZDate(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, timezone).getTime(),
  );
}

/** Weekday of a calendar day, independent of the server timezone. */
export function weekdayOf(date: string): number {
  const { year, month, day } = parseDay(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Bookable start times for one day.
 *
 * Each working-hours range is walked in steps of `intervalMinutes`; a start
 * is kept when the whole service fits in the range, respects the minimum
 * notice and does not overlap anything the professional already has. Wall
 * clock times are converted to instants in the organization's timezone, so
 * the result is correct no matter where the server runs (and across DST).
 */
export function computeSlots(query: SlotQuery): Slot[] {
  const weekday = weekdayOf(query.date);
  const earliest = query.now.getTime() + query.minNoticeMinutes * MINUTE_MS;
  const byStart = new Map<number, Slot>();

  for (const professional of query.professionals) {
    const ranges = professional.workingHours.filter((hours) => hours.weekday === weekday);

    for (const range of ranges) {
      for (
        let minute = range.startMinute;
        minute + query.durationMinutes <= range.endMinute;
        minute += query.intervalMinutes
      ) {
        const start = localTime(query.date, minute, query.timezone);
        if (start.getTime() < earliest) continue;

        const end = new Date(start.getTime() + query.durationMinutes * MINUTE_MS);
        if (professional.busy.some((busy) => overlaps({ start, end }, busy))) continue;

        const key = start.getTime();
        const slot = byStart.get(key) ?? { startsAt: start, endsAt: end, professionalIds: [] };
        if (!slot.professionalIds.includes(professional.id)) {
          slot.professionalIds.push(professional.id);
        }
        byStart.set(key, slot);
      }
    }
  }

  return [...byStart.values()].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
