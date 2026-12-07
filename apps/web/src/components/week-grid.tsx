'use client';

import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { dayOf, minutesOfDay, time } from '@/lib/format';
import type { Appointment } from '@/lib/types';

const HOUR_HEIGHT = 64;

interface Placed {
  appointment: Appointment;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}

/**
 * Side-by-side layout for appointments that overlap inside one column.
 * Overlapping appointments form a cluster; each takes the first free lane
 * and every member of the cluster shares the cluster's lane count.
 */
export function placeInLanes(
  items: { appointment: Appointment; start: number; end: number }[],
): Placed[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed[] = [];
  let cluster: Placed[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    for (const item of cluster) item.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (item.start >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    const entry = { ...item, lane, lanes: 1 };
    cluster.push(entry);
    placed.push(entry);
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  closeCluster();
  return placed;
}

export interface GridColumn {
  key: string;
  header: ReactNode;
  highlighted?: boolean;
  /** Draws the "now" line in this column. */
  showNow?: boolean;
  appointments: Appointment[];
}

/**
 * A ruled time grid. Columns are days (week view) or professionals (day
 * view); appointments are highlighter strokes positioned by time.
 */
export function TimeGrid({
  columns,
  timezone,
  firstHour,
  lastHour,
  onSelect,
  minColumnWidth = 110,
}: {
  columns: GridColumn[];
  timezone: string;
  firstHour: number;
  lastHour: number;
  onSelect: (appointment: Appointment) => void;
  minColumnWidth?: number;
}) {
  const nowMinute = minutesOfDay(new Date(), timezone);
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  const height = hours.length * HOUR_HEIGHT;

  return (
    <div className="overflow-x-auto rounded-2xl border border-rule bg-sheet">
      <div
        className="grid"
        style={{
          gridTemplateColumns: `56px repeat(${columns.length}, minmax(${minColumnWidth}px, 1fr))`,
        }}
      >
        <div className="sticky left-0 z-10 border-b border-rule bg-sheet" />
        {columns.map((column) => (
          <div
            key={column.key}
            className={clsx(
              'border-b border-l border-rule px-2 py-3 text-center',
              column.highlighted && 'bg-marker/15',
            )}
          >
            {column.header}
          </div>
        ))}

        <div className="sticky left-0 z-10 bg-sheet" style={{ height }}>
          {hours.map((hour, index) => (
            <span
              key={hour}
              className="absolute right-2 -translate-y-1/2 font-mono text-[11px] text-faint"
              style={{ top: index * HOUR_HEIGHT }}
            >
              {index === 0 ? '' : `${String(hour).padStart(2, '0')}:00`}
            </span>
          ))}
        </div>

        {columns.map((column) => {
          const items = column.appointments.map((appointment) => {
            const start = minutesOfDay(new Date(appointment.startsAt), timezone);
            return { appointment, start, end: start + appointment.service.durationMinutes };
          });

          return (
            <div
              key={column.key}
              className="relative border-l border-rule"
              style={{
                height,
                backgroundImage: `repeating-linear-gradient(to bottom, var(--color-rule) 0, var(--color-rule) 1px, transparent 1px, transparent ${HOUR_HEIGHT}px)`,
              }}
            >
              {column.showNow && nowMinute >= firstHour * 60 && nowMinute <= lastHour * 60 && (
                <div
                  aria-hidden
                  className="absolute inset-x-0 z-20 h-0.5 bg-ink"
                  style={{ top: ((nowMinute - firstHour * 60) / 60) * HOUR_HEIGHT }}
                >
                  <span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-ink" />
                </div>
              )}

              {placeInLanes(items).map(({ appointment, start, end, lane, lanes }) => {
                const faded = appointment.status === 'canceled' || appointment.status === 'no_show';
                const blockHeight = Math.max(((end - start) / 60) * HOUR_HEIGHT - 3, 20);
                return (
                  <button
                    key={appointment.id}
                    type="button"
                    onClick={() => onSelect(appointment)}
                    title={`${time(appointment.startsAt, timezone)} · ${appointment.customer.name} · ${appointment.service.name}`}
                    className={clsx(
                      'marker absolute overflow-hidden px-2 py-1 text-left transition hover:z-10 hover:shadow-md focus-visible:z-10',
                      faded && 'opacity-40 grayscale',
                    )}
                    style={
                      {
                        '--marker': appointment.professional.color,
                        top: ((start - firstHour * 60) / 60) * HOUR_HEIGHT + 1.5,
                        height: blockHeight,
                        left: `calc(${(lane / lanes) * 100}% + 3px)`,
                        width: `calc(${100 / lanes}% - 6px)`,
                      } as CSSProperties
                    }
                  >
                    <span
                      className={clsx(
                        'block truncate text-xs font-semibold leading-tight',
                        faded && 'line-through',
                      )}
                    >
                      {appointment.customer.name}
                    </span>
                    {blockHeight > 30 && (
                      <span className="block truncate text-[11px] leading-tight text-ink/70">
                        {time(appointment.startsAt, timezone)} · {appointment.service.name}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function appointmentsOnDay(appointments: Appointment[], day: string, timezone: string) {
  return appointments.filter(
    (appointment) => dayOf(new Date(appointment.startsAt), timezone) === day,
  );
}
