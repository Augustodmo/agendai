'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { Swatch } from './ui';

/** Highlighter colors available for services and professionals. */
export const MARKERS = ['#FFD84D', '#7BE0B0', '#9DB4FF', '#FF9EB5', '#FFB37A', '#C9A7FF'];

export function ColorPicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue ?? MARKERS[0]);
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Cor na agenda</legend>
      <input type="hidden" name={name} value={value} />
      <div className="flex gap-2">
        {MARKERS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Cor ${color}`}
            aria-pressed={value === color}
            onClick={() => setValue(color)}
            className={clsx(
              'rounded-lg p-1.5 ring-2 transition',
              value === color ? 'ring-ink' : 'ring-transparent hover:ring-rule',
            )}
          >
            <Swatch color={color} className="h-5 w-8" />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
