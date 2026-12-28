'use client'

// Lets one save reach several clients. The other clients' plans are replaced, so the choice is
// closed by default and names everybody it will touch.

import type { JSX } from 'react'
import { useState } from 'react'

import type { Profile } from '@repo/types'

import { field } from '@/components/ui'
import { matchesName, nameOf } from '@/lib/coach/clients'

export interface AlsoApplyToProps {
  /** Active clients other than the open one. */
  others: readonly Profile[]
  selectedIds: readonly string[]
  onChange: (ids: string[]) => void
  /** What gets replaced, for example "programı". */
  what: string
}

const SEARCH_FROM = 8

export function AlsoApplyTo({
  others,
  selectedIds,
  onChange,
  what,
}: AlsoApplyToProps): JSX.Element | null {
  const [search, setSearch] = useState('')
  if (others.length === 0) return null
  const shown = others.filter((profile) => matchesName(profile, search))
  const isAll = selectedIds.length === others.length

  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-bold text-accent">
        {selectedIds.length === 0
          ? 'Başka danışanlara da uygula'
          : `${selectedIds.length} danışana daha uygulanacak`}
      </summary>
      <fieldset className="mt-1 max-w-md space-y-3 rounded-control border border-border p-4">
        <legend className="sr-only">Aynı kaydın uygulanacağı danışanlar</legend>
        <p className="text-sm text-fg-muted">Seçtiklerinin şimdiki {what} bununla değişir.</p>
        {others.length >= SEARCH_FROM ? (
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Uygulanacak danışanlarda ara"
            placeholder="Ada göre ara"
            className={field}
          />
        ) : null}
        <button
          type="button"
          onClick={() => onChange(isAll ? [] : others.map((profile) => profile.id))}
          className="min-h-11 text-base font-bold text-accent"
        >
          {isAll ? 'Seçimi temizle' : 'Hepsini seç'}
        </button>
        <ul className="max-h-60 overflow-y-auto">
          {shown.map((profile) => (
            <li key={profile.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-fg">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(profile.id)}
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...selectedIds, profile.id]
                        : selectedIds.filter((id) => id !== profile.id)
                    )
                  }
                  className="h-5 w-5 shrink-0 accent-[rgb(var(--color-brand))]"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">{nameOf(profile)}</span>
              </label>
            </li>
          ))}
          {shown.length === 0 ? (
            <li className="text-base text-fg-muted">Bu adla danışan yok.</li>
          ) : null}
        </ul>
      </fieldset>
    </details>
  )
}
