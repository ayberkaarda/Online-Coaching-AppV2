'use client'

// A row of exclusive choices. The chosen one is ink on canvas, so it never competes with the
// brand-filled main action of the same screen.

import type { JSX } from 'react'

import { cn } from '@/lib/utils'

export interface ChipOption<T extends string> {
  value: T
  label: string
  count?: number
}

export interface ChipFilterProps<T extends string> {
  label: string
  options: readonly ChipOption<T>[]
  value: T
  onChange: (value: T) => void
}

export function ChipFilter<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChipFilterProps<T>): JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-11 min-w-11 rounded-control px-1.5 text-sm font-bold whitespace-nowrap md:min-h-9',
            option.value === value
              ? 'bg-fg text-canvas'
              : 'bg-surface-sunken text-fg hover:bg-border active:bg-border'
          )}
        >
          {option.label}
          {option.count ? <span className="ml-[3px] font-mono">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}
