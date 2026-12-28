'use client'

import type { JSX } from 'react'
import { useState } from 'react'

import { KIND_ICONS } from '@/components/queue/QueueList'
import { ChipFilter, QueryState, Skeleton, field } from '@/components/ui'
import {
  filterClientRows,
  hasLostStreak,
  nameOf,
  type ClientFilter,
  type ClientRow,
} from '@/lib/coach/clients'
import { KIND_LABELS } from '@/lib/coach/queue'
import { cn } from '@/lib/utils'

export interface ClientListProps {
  rows: readonly ClientRow[]
  selectedId: string | null
  onSelect: (id: string) => void
  query: {
    isLoading: boolean
    isError: boolean
    isSuccess: boolean
    error: unknown
    refetch: () => unknown
  }
}

export function ClientList({ rows, selectedId, onSelect, query }: ClientListProps): JSX.Element {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ClientFilter>('all')

  const shown = filterClientRows(rows, filter, search)
  const active = rows.filter((row) => row.profile.is_active)
  const lostStreaks = rows.filter((row) => hasLostStreak(row.profile)).length

  return (
    <>
      <header className="space-y-3 px-4 pt-5 pb-3">
        <h1 className="text-20 font-bold text-fg md:text-base">
          {query.isSuccess ? `${active.length} danışan` : 'Danışanlar'}
        </h1>
        <label htmlFor="client-search" className="sr-only">
          Danışan ara
        </label>
        <input
          id="client-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Ada göre ara"
          autoComplete="off"
          className={field}
        />
        <ChipFilter
          label="Danışan süzgeci"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Hepsi' },
            {
              value: 'waiting',
              label: 'İşi olan',
              count: rows.filter((row) => row.waiting.length > 0).length,
            },
            { value: 'streak-lost', label: 'Serisi biten', count: lostStreaks },
          ]}
        />
      </header>

      <div className={cn('min-h-0 flex-1 pb-4 md:overflow-y-auto', shown.length === 0 && 'px-4')}>
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError && rows.length === 0}
          error={query.error}
          onRetry={() => void query.refetch()}
          skeleton={
            <div className="space-y-5 px-4 py-3" aria-hidden="true">
              {Array.from({ length: 9 }, (_, index) => (
                <Skeleton key={index} className="h-5 w-4/5" />
              ))}
            </div>
          }
        >
          {shown.length === 0 ? (
            <p className="py-3 text-base text-fg-muted">
              {rows.length === 0
                ? 'Henüz danışan yok. Kullanıcı yönetiminden davet edebilirsin.'
                : search.trim() !== ''
                  ? 'Bu adla danışan yok.'
                  : 'Bu süzgeçte danışan yok.'}
            </p>
          ) : (
            <ul>
              {shown.map((row) => (
                <ClientListRow
                  key={row.profile.id}
                  row={row}
                  isSelected={row.profile.id === selectedId}
                  onSelect={onSelect}
                />
              ))}
            </ul>
          )}
        </QueryState>
      </div>
    </>
  )
}

function ClientListRow({
  row: { profile, waiting },
  isSelected,
  onSelect,
}: {
  row: ClientRow
  isSelected: boolean
  onSelect: (id: string) => void
}): JSX.Element {
  return (
    // Rows out of view are not laid out, so a list of hundreds stays quick.
    <li className="[contain-intrinsic-size:auto_2.75rem] [content-visibility:auto]">
      <button
        type="button"
        onClick={() => onSelect(profile.id)}
        aria-current={isSelected ? 'true' : undefined}
        className={cn(
          'flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-base',
          isSelected
            ? 'bg-brand font-bold text-brand-fg'
            : profile.is_active
              ? 'text-fg hover:bg-surface-sunken active:bg-surface-sunken'
              : 'text-fg-muted hover:bg-surface-sunken active:bg-surface-sunken'
        )}
      >
        <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
          {nameOf(profile)}
          {profile.is_active ? null : <span className="block text-sm">Pasif</span>}
        </span>
        {waiting.map((kind) => {
          const Icon = KIND_ICONS[kind]
          return (
            <Icon
              key={kind}
              role="img"
              aria-label={`${KIND_LABELS[kind]} bekliyor`}
              className="h-4.5 w-4.5 shrink-0"
            />
          )
        })}
      </button>
    </li>
  )
}
