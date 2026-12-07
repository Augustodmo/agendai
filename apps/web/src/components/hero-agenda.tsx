import type { CSSProperties } from 'react';

const DAYS = ['Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const START = 9;
const HOURS = 9;
const ROW = 36;

/** [day, start hour, length in hours, color, label] */
const BOOKINGS: [number, number, number, string, string][] = [
  [0, 9, 1, '#FFD84D', 'Corte · Ana'],
  [0, 11, 0.5, '#7BE0B0', 'Barba · Caio'],
  [0, 14, 1.5, '#9DB4FF', 'Corte + barba'],
  [1, 10, 1, '#7BE0B0', 'Corte · Davi'],
  [1, 13, 1, '#FFD84D', 'Pigmentação'],
  [1, 16, 1, '#FF9EB5', 'Corte · Léo'],
  [2, 9, 1.5, '#9DB4FF', 'Corte + barba'],
  [2, 12, 1, '#FFD84D', 'Corte · Rui'],
  [2, 15, 1, '#7BE0B0', 'Barba · Ivo'],
  [3, 9.5, 1, '#FF9EB5', 'Sobrancelha'],
  [3, 11, 1, '#FFD84D', 'Corte · Bia'],
  [3, 14, 2, '#9DB4FF', 'Corte + barba'],
  [4, 9, 1, '#7BE0B0', 'Corte · Gil'],
  [4, 10, 1, '#FFD84D', 'Barba · Téo'],
  [4, 12, 1, '#9DB4FF', 'Corte · Nei'],
];

/**
 * The hero illustration: a paper agenda filling up with highlighter
 * strokes, one booking after the other.
 */
export function HeroAgenda() {
  return (
    <div
      aria-hidden
      className="relative rotate-[0.6deg] rounded-[28px] border border-rule bg-sheet p-5 shadow-[0_30px_60px_-30px_rgba(23,32,54,0.35)]"
    >
      <div className="mb-3 flex items-baseline justify-between">
        <p className="font-display text-sm font-semibold">Semana de 3 a 8 de nov.</p>
        <p className="font-mono text-[11px] text-faint">Barbearia Navalha</p>
      </div>

      <div className="grid grid-cols-[34px_repeat(5,1fr)] gap-x-1.5">
        <div />
        {DAYS.map((day) => (
          <p key={day} className="pb-2 text-center font-mono text-[11px] uppercase text-muted">
            {day}
          </p>
        ))}

        <div className="relative" style={{ height: HOURS * ROW }}>
          {Array.from({ length: HOURS }, (_, i) => (
            <span
              key={i}
              className="absolute right-1 -translate-y-1/2 font-mono text-[10px] text-faint"
              style={{ top: i * ROW }}
            >
              {START + i}h
            </span>
          ))}
        </div>

        {DAYS.map((day, dayIndex) => (
          <div
            key={day}
            className="relative border-l border-rule/70"
            style={{
              height: HOURS * ROW,
              backgroundImage: `repeating-linear-gradient(to bottom, var(--color-rule) 0, var(--color-rule) 1px, transparent 1px, transparent ${ROW}px)`,
            }}
          >
            {BOOKINGS.filter(([d]) => d === dayIndex).map(([, hour, length, color, label], i) => (
              <div
                key={`${hour}-${label}`}
                className="marker absolute inset-x-1 animate-swipe overflow-hidden px-1.5 py-1"
                style={
                  {
                    '--marker': color,
                    top: (hour - START) * ROW + 2,
                    height: length * ROW - 4,
                    animationDelay: `${300 + (dayIndex * 3 + i) * 140}ms`,
                  } as CSSProperties
                }
              >
                <span className="block truncate text-[10px] font-medium leading-tight text-ink">
                  {label}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div
        className="absolute -bottom-6 -left-6 hidden w-64 animate-rise rounded-2xl bg-ink p-4 text-white shadow-xl sm:block"
        style={{ animationDelay: '2.6s' }}
      >
        <p className="font-mono text-[11px] uppercase tracking-wide text-marker">
          Novo agendamento
        </p>
        <p className="mt-1 font-medium">Corte + barba com Lucas</p>
        <p className="text-sm text-white/70">Quinta, 6 de nov. às 15:00</p>
      </div>
    </div>
  );
}
