import {
  computeSlots,
  localTime,
  type ProfessionalSchedule,
  type SlotQuery,
  weekdayOf,
} from './slots.js';

const SP = 'America/Sao_Paulo';
// 2026-11-03 is a Tuesday.
const TUESDAY = '2026-11-03';
const at = (iso: string) => new Date(iso);

function query(overrides: Partial<SlotQuery> = {}): SlotQuery {
  return {
    date: TUESDAY,
    timezone: SP,
    durationMinutes: 30,
    intervalMinutes: 30,
    minNoticeMinutes: 0,
    now: at('2026-11-01T00:00:00Z'),
    professionals: [
      {
        id: 'ana',
        workingHours: [{ weekday: 2, startMinute: 9 * 60, endMinute: 11 * 60 }],
        busy: [],
      },
    ],
    ...overrides,
  };
}

const times = (slots: ReturnType<typeof computeSlots>) =>
  slots.map((slot) => slot.startsAt.toISOString().slice(11, 16));

describe('localTime', () => {
  it('converts wall clock in São Paulo (UTC-3) to an instant', () => {
    expect(localTime(TUESDAY, 9 * 60, SP).toISOString()).toBe('2026-11-03T12:00:00.000Z');
  });

  it('follows daylight saving time where it exists', () => {
    // New York: EDT (UTC-4) until Nov 1st 2026, EST (UTC-5) after.
    expect(localTime('2026-10-30', 9 * 60, 'America/New_York').toISOString()).toBe(
      '2026-10-30T13:00:00.000Z',
    );
    expect(localTime('2026-11-02', 9 * 60, 'America/New_York').toISOString()).toBe(
      '2026-11-02T14:00:00.000Z',
    );
  });

  it('handles midnight at the end of the day', () => {
    expect(localTime(TUESDAY, 24 * 60, SP).toISOString()).toBe('2026-11-04T03:00:00.000Z');
  });
});

describe('weekdayOf', () => {
  it('does not depend on the server timezone', () => {
    expect(weekdayOf('2026-11-03')).toBe(2);
    expect(weekdayOf('2026-11-08')).toBe(0);
  });
});

describe('computeSlots', () => {
  it('walks the working hours in steps of the interval', () => {
    // 09:00-11:00 local = 12:00-14:00Z
    expect(times(computeSlots(query()))).toEqual(['12:00', '12:30', '13:00', '13:30']);
  });

  it('only offers starts where the whole service fits before closing', () => {
    const slots = computeSlots(query({ durationMinutes: 45, intervalMinutes: 15 }));
    expect(times(slots)).toEqual(['12:00', '12:15', '12:30', '12:45', '13:00', '13:15']);
    expect(slots.at(-1)?.endsAt.toISOString()).toBe('2026-11-03T14:00:00.000Z');
  });

  it('returns nothing on a day without working hours', () => {
    expect(computeSlots(query({ date: '2026-11-04' }))).toEqual([]);
  });

  it('respects a lunch break split into two ranges', () => {
    const slots = computeSlots(
      query({
        durationMinutes: 60,
        intervalMinutes: 60,
        professionals: [
          {
            id: 'ana',
            busy: [],
            workingHours: [
              { weekday: 2, startMinute: 9 * 60, endMinute: 12 * 60 },
              { weekday: 2, startMinute: 13 * 60, endMinute: 15 * 60 },
            ],
          },
        ],
      }),
    );
    expect(times(slots)).toEqual(['12:00', '13:00', '14:00', '16:00', '17:00']);
  });

  it('skips anything that overlaps an existing appointment', () => {
    const slots = computeSlots(
      query({
        professionals: [
          {
            id: 'ana',
            workingHours: [{ weekday: 2, startMinute: 9 * 60, endMinute: 11 * 60 }],
            busy: [{ start: at('2026-11-03T12:15:00Z'), end: at('2026-11-03T12:45:00Z') }],
          },
        ],
      }),
    );
    expect(times(slots)).toEqual(['13:00', '13:30']);
  });

  it('lets a slot start exactly when the previous appointment ends', () => {
    const slots = computeSlots(
      query({
        professionals: [
          {
            id: 'ana',
            workingHours: [{ weekday: 2, startMinute: 9 * 60, endMinute: 11 * 60 }],
            busy: [{ start: at('2026-11-03T12:00:00Z'), end: at('2026-11-03T12:30:00Z') }],
          },
        ],
      }),
    );
    expect(times(slots)[0]).toBe('12:30');
  });

  it('enforces the minimum notice', () => {
    const slots = computeSlots(query({ now: at('2026-11-03T11:15:00Z'), minNoticeMinutes: 90 }));
    // now + 90min = 12:45Z, so 12:00 and 12:30 are too soon.
    expect(times(slots)).toEqual(['13:00', '13:30']);
  });

  it('merges professionals and tells who is free at each time', () => {
    const team: ProfessionalSchedule[] = [
      {
        id: 'ana',
        workingHours: [{ weekday: 2, startMinute: 9 * 60, endMinute: 10 * 60 }],
        busy: [],
      },
      {
        id: 'bia',
        workingHours: [{ weekday: 2, startMinute: 9 * 60 + 30, endMinute: 10 * 60 + 30 }],
        busy: [],
      },
    ];
    const slots = computeSlots(query({ professionals: team }));

    expect(
      slots.map((slot) => [slot.startsAt.toISOString().slice(11, 16), slot.professionalIds]),
    ).toEqual([
      ['12:00', ['ana']],
      ['12:30', ['ana', 'bia']],
      ['13:00', ['bia']],
    ]);
  });
});
