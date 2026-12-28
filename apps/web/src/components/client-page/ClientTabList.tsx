'use client'

import type { JSX, KeyboardEvent } from 'react'
import { useEffect, useRef } from 'react'

import type { CLIENT_TABS, ClientTab } from '@/lib/coach/client-tabs'
import { cn } from '@/lib/utils'

export interface ClientTabListProps {
  tabs: readonly (typeof CLIENT_TABS)[number][]
  value: ClientTab
  onChange: (tab: ClientTab) => void
}

export function ClientTabList({ tabs, value, onChange }: ClientTabListProps): JSX.Element {
  const listRef = useRef<HTMLDivElement | null>(null)

  // On a phone the open tab may start outside the scrolled strip.
  useEffect(() => {
    const list = listRef.current
    const tab = document.getElementById(`tab-${value}`)
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2
  }, [value])

  function handleKeyDown(event: KeyboardEvent): void {
    const index = tabs.findIndex((tab) => tab.key === value)
    const next = {
      ArrowRight: tabs[(index + 1) % tabs.length],
      ArrowLeft: tabs[(index - 1 + tabs.length) % tabs.length],
      Home: tabs[0],
      End: tabs.at(-1),
    }[event.key]
    if (!next) return
    event.preventDefault()
    onChange(next.key)
    document.getElementById(`tab-${next.key}`)?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Danışan sekmeleri"
      onKeyDown={handleKeyDown}
      className="hide-scrollbar relative flex overflow-x-auto border-b border-border"
    >
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          id={`tab-${tab.key}`}
          role="tab"
          aria-selected={tab.key === value}
          aria-controls={`panel-${tab.key}`}
          tabIndex={tab.key === value ? 0 : -1}
          onClick={() => onChange(tab.key)}
          className={cn(
            'min-h-11 border-b-3 px-3.5 text-base font-semibold whitespace-nowrap',
            tab.key === value
              ? 'border-accent text-accent'
              : 'border-transparent text-fg hover:border-border-control'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
