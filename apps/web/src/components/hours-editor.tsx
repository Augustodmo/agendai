'use client';

import { Plus, Trash2 } from 'lucide-react';
import { minutesToHHMM, WEEKDAYS } from '@/lib/format';
import type { WorkingHours } from '@/lib/types';

/** 24h time picker in 15-minute steps: browsers render <input type="time"> in AM/PM in some locales. */
export function TimeSelect({
  label,
  value,
  onChange,
  min = 0,
  max = 1425,
  step = 15,
}: {
  label: string;
  value: number;
  onChange: (minute: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const options = [];
  for (let minute = min; minute <= max; minute += step) options.push(minute);
  if (!options.includes(value)) options.push(value);
  options.sort((a, b) => a - b);

  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-9 rounded-lg border border-rule bg-sheet px-2 font-mono text-sm"
    >
      {options.map((minute) => (
        <option key={minute} value={minute}>
          {minutesToHHMM(minute)}
        </option>
      ))}
    </select>
  );
}

// Week starts on Monday, as people in Brazil read a work week.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Weekly working hours: each day can be off or have several ranges (e.g. a lunch break). */
export function HoursEditor({
  value,
  onChange,
}: {
  value: WorkingHours[];
  onChange: (hours: WorkingHours[]) => void;
}) {
  const rangesOf = (weekday: number) => value.filter((range) => range.weekday === weekday);

  const replaceDay = (weekday: number, ranges: WorkingHours[]) =>
    onChange([...value.filter((range) => range.weekday !== weekday), ...ranges]);

  return (
    <div className="divide-y divide-rule rounded-xl border border-rule">
      {ORDER.map((weekday) => {
        const ranges = rangesOf(weekday);
        const open = ranges.length > 0;
        return (
          <div key={weekday} className="flex flex-wrap items-start gap-3 px-3 py-2.5">
            <label className="flex w-28 items-center gap-2 pt-1.5 text-sm">
              <input
                type="checkbox"
                checked={open}
                onChange={(event) =>
                  replaceDay(
                    weekday,
                    event.target.checked ? [{ weekday, startMinute: 540, endMinute: 1080 }] : [],
                  )
                }
                className="size-4 accent-ink"
              />
              {WEEKDAYS[weekday]}
            </label>

            {open ? (
              <div className="flex flex-1 flex-col gap-2">
                {ranges.map((range, index) => (
                  <div key={`${index}-${range.startMinute}`} className="flex items-center gap-2">
                    <TimeSelect
                      label={`${WEEKDAYS[weekday]}: início`}
                      value={range.startMinute}
                      max={1425}
                      onChange={(minute) =>
                        replaceDay(
                          weekday,
                          ranges.map((item, i) =>
                            i === index ? { ...item, startMinute: minute } : item,
                          ),
                        )
                      }
                    />
                    <span className="text-faint">até</span>
                    <TimeSelect
                      label={`${WEEKDAYS[weekday]}: fim`}
                      value={range.endMinute}
                      min={15}
                      max={1440}
                      onChange={(minute) =>
                        replaceDay(
                          weekday,
                          ranges.map((item, i) =>
                            i === index ? { ...item, endMinute: minute } : item,
                          ),
                        )
                      }
                    />
                    {ranges.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remover intervalo"
                        onClick={() =>
                          replaceDay(
                            weekday,
                            ranges.filter((_, i) => i !== index),
                          )
                        }
                        className="rounded-lg p-1.5 text-muted hover:bg-ink/5"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                    {index === ranges.length - 1 && (
                      <button
                        type="button"
                        aria-label="Adicionar intervalo (ex.: depois do almoço)"
                        title="Adicionar intervalo"
                        onClick={() =>
                          replaceDay(weekday, [
                            ...ranges,
                            {
                              weekday,
                              startMinute: Math.min(range.endMinute + 60, 1380),
                              endMinute: Math.min(range.endMinute + 240, 1440),
                            },
                          ])
                        }
                        className="rounded-lg p-1.5 text-muted hover:bg-ink/5"
                      >
                        <Plus className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="pt-1.5 text-sm text-faint">Não atende</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** "Ter a Sex 09:00–12:00, 13:00–19:00 · Sáb 08:00–14:00" */
export function summarizeHours(hours: WorkingHours[]): string {
  const short = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const byDay = ORDER.map((weekday) => ({
    weekday,
    text: hours
      .filter((range) => range.weekday === weekday)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map((range) => `${minutesToHHMM(range.startMinute)}–${minutesToHHMM(range.endMinute)}`)
      .join(', '),
  })).filter((day) => day.text);

  const groups: { from: number; to: number; text: string }[] = [];
  for (const day of byDay) {
    const last = groups.at(-1);
    if (
      last &&
      last.text === day.text &&
      ORDER.indexOf(day.weekday) === ORDER.indexOf(last.to) + 1
    ) {
      last.to = day.weekday;
    } else {
      groups.push({ from: day.weekday, to: day.weekday, text: day.text });
    }
  }

  if (groups.length === 0) return 'Sem horários cadastrados';
  return groups
    .map((group) =>
      group.from === group.to
        ? `${short[group.from]} ${group.text}`
        : `${short[group.from]} a ${short[group.to]} ${group.text}`,
    )
    .join(' · ');
}
