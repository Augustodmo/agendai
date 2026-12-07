import { canChangeStatus } from '../modules/appointments/appointments.dto.js';
import { assertValidWorkingHours } from '../modules/catalog/catalog.service.js';
import { toIcs } from '../modules/public/ics.js';
import { addDays, dayIn, daysBetween, formatLong, formatMoney, startOfWeek } from './dates.js';
import { slugify } from './slug.js';

describe('slugify', () => {
  it.each([
    ['Barbearia Navalha', 'barbearia-navalha'],
    ['Studio Zé & Cia.', 'studio-ze-cia'],
    ['  Clínica São João  ', 'clinica-sao-joao'],
    ['!!!', ''],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('caps the length without leaving a trailing hyphen', () => {
    const slug = slugify(`${'a'.repeat(47)} b`);
    expect(slug.length).toBeLessThanOrEqual(48);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('dates', () => {
  it('finds the local day of an instant', () => {
    // 01:30Z on Nov 4 is still Nov 3 in São Paulo.
    expect(dayIn('America/Sao_Paulo', new Date('2026-11-04T01:30:00Z'))).toBe('2026-11-03');
  });

  it('does calendar arithmetic', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-10-27', '2026-11-03')).toBe(7);
    expect(startOfWeek('2026-11-05')).toBe('2026-11-02');
    expect(startOfWeek('2026-11-08')).toBe('2026-11-02');
  });

  it('formats for humans in Portuguese', () => {
    expect(formatLong(new Date('2026-11-03T17:30:00Z'), 'America/Sao_Paulo')).toBe(
      'Terça-feira, 3 de novembro às 14:30',
    );
    expect(formatMoney(7000).replace(/\s/g, ' ')).toBe('R$ 70,00');
  });
});

describe('working hours validation', () => {
  it('accepts separate ranges on the same day', () => {
    expect(() =>
      assertValidWorkingHours([
        { weekday: 2, startMinute: 540, endMinute: 720 },
        { weekday: 2, startMinute: 780, endMinute: 1080 },
      ]),
    ).not.toThrow();
  });

  it('rejects overlaps and inverted ranges', () => {
    expect(() =>
      assertValidWorkingHours([
        { weekday: 2, startMinute: 540, endMinute: 720 },
        { weekday: 2, startMinute: 700, endMinute: 900 },
      ]),
    ).toThrow(/sobrepostos/);
    expect(() =>
      assertValidWorkingHours([{ weekday: 1, startMinute: 600, endMinute: 600 }]),
    ).toThrow();
  });
});

describe('appointment status changes', () => {
  it('allows the normal flow and blocks going back', () => {
    expect(canChangeStatus('scheduled', 'confirmed')).toBe(true);
    expect(canChangeStatus('confirmed', 'completed')).toBe(true);
    expect(canChangeStatus('scheduled', 'no_show')).toBe(true);
    expect(canChangeStatus('completed', 'canceled')).toBe(false);
    expect(canChangeStatus('canceled', 'confirmed')).toBe(false);
  });
});

describe('toIcs', () => {
  const ics = toIcs({
    uid: 'abc',
    title: 'Corte; barba, e lavagem',
    description: 'Com Rafael\nTraga referência',
    location: 'Av. Brasil, 4120 · Maringá',
    startsAt: new Date('2026-11-03T17:30:00Z'),
    endsAt: new Date('2026-11-03T18:30:00Z'),
    createdAt: new Date('2026-10-27T10:00:00Z'),
  });

  it('is a valid VCALENDAR with CRLF line endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART:20261103T173000Z');
    expect(ics).toContain('DTEND:20261103T183000Z');
  });

  it('escapes special characters', () => {
    expect(ics).toContain('SUMMARY:Corte\\; barba\\, e lavagem');
    expect(ics).toContain('DESCRIPTION:Com Rafael\\nTraga referência');
  });

  it('folds long lines at 75 octets', () => {
    const long = toIcs({
      uid: 'x',
      title: 'Á'.repeat(60),
      startsAt: new Date(),
      endsAt: new Date(),
      createdAt: new Date(),
    });
    for (const line of long.split('\r\n')) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
    }
    expect(long).toContain('\r\n Á');
  });
});
