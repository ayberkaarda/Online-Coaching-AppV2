'use client'

// Accounts: invite, activity, access. Answering forms moved to the queue, editing plans to the
// client page. The open account lives in the URL (`user`, or `new` for the invitation).

import { UserPlus } from 'lucide-react'
import type { JSX } from 'react'
import { useState } from 'react'

import { useLastCheckins, useProfiles } from '@repo/api-client'

import { InviteClientForm } from '@/components/InviteClientForm'
import { ChipFilter, QueryState, Skeleton, buttonOutline, field } from '@/components/ui'
import { UserDetail } from '@/components/users/UserDetail'
import { UserList } from '@/components/users/UserList'
import { describeCheckin, isCheckinLate } from '@/lib/coach/checkin'
import { buildClientRows, matchesName } from '@/lib/coach/clients'
import { useUrlParams } from '@/lib/url-params'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'

type UserFilter = 'all' | 'late' | 'passive'

export function UsersScreen(): JSX.Element {
  const [params, setParams] = useUrlParams()
  const now = useNow()
  const profilesQuery = useProfiles()
  const { data: lastCheckins } = useLastCheckins()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<UserFilter>('all')

  const users = buildClientRows(profilesQuery.data ?? [], []).map(({ profile }) => ({
    profile,
    checkinText: lastCheckins ? describeCheckin(lastCheckins[profile.id], now) : '',
  }))
  const isLate = (id: string): boolean =>
    lastCheckins !== undefined && isCheckinLate(lastCheckins[id], now)
  const late = users.filter(({ profile }) => profile.is_active && isLate(profile.id))
  const passive = users.filter(({ profile }) => profile.is_active === false)
  const shown = (filter === 'late' ? late : filter === 'passive' ? passive : users).filter(
    ({ profile }) => matchesName(profile, search)
  )

  const openId = params.get('user')
  const selected = users.find(({ profile }) => profile.id === openId)
  const isInviting = openId === 'new'

  return (
    <main id="main-content" className="md:flex md:h-dvh">
      <div
        className={cn(
          'flex min-h-0 flex-col md:w-80 md:shrink-0 md:border-r md:border-border',
          (selected || isInviting) && 'max-md:hidden'
        )}
      >
        <header className="space-y-3 px-5 pt-5 pb-3">
          <h1 className="text-31 font-extrabold text-fg">Kullanıcı yönetimi</h1>
          <button
            type="button"
            onClick={() => setParams({ user: 'new' })}
            className={cn(buttonOutline, 'w-full', !selected && 'md:hidden')}
          >
            <UserPlus aria-hidden="true" className="h-5 w-5 shrink-0" />
            Danışan davet et
          </button>
          <label htmlFor="user-search" className="sr-only">
            Kullanıcı ara
          </label>
          <input
            id="user-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Ada göre ara"
            autoComplete="off"
            className={field}
          />
          <ChipFilter<UserFilter>
            label="Kullanıcı süzgeci"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Hepsi', count: users.length },
              { value: 'late', label: 'Formu geciken', count: late.length },
              { value: 'passive', label: 'Pasif', count: passive.length },
            ]}
          />
        </header>
        <div
          className={cn(
            'min-h-0 flex-1 pb-4 md:overflow-y-auto',
            shown.length === 0 && !profilesQuery.isLoading && 'px-5'
          )}
        >
          <QueryState
            isLoading={profilesQuery.isLoading}
            isError={profilesQuery.isError && users.length === 0}
            error={profilesQuery.error}
            onRetry={() => void profilesQuery.refetch()}
            skeleton={
              <div className="space-y-6 px-5 py-3" aria-hidden="true">
                {Array.from({ length: 7 }, (_, index) => (
                  <Skeleton key={index} className="h-12 w-full" />
                ))}
              </div>
            }
          >
            {shown.length === 0 ? (
              <p className="py-3 text-base text-fg-muted">
                {users.length === 0 ? 'Henüz danışan yok.' : 'Buna uyan kullanıcı yok.'}
              </p>
            ) : (
              <UserList
                rows={shown}
                selectedId={selected?.profile.id ?? null}
                onSelect={(id) => setParams({ user: id })}
              />
            )}
          </QueryState>
        </div>
      </div>

      <div
        className={cn(
          'min-w-0 flex-1 md:overflow-y-auto',
          !selected && !isInviting && 'max-md:hidden'
        )}
      >
        {selected ? (
          <UserDetail
            key={selected.profile.id}
            profile={selected.profile}
            now={now}
            checkinText={selected.checkinText}
            onBack={() => setParams({ user: null })}
          />
        ) : (
          <InviteClientForm onBack={() => setParams({ user: null })} />
        )}
      </div>
    </main>
  )
}
