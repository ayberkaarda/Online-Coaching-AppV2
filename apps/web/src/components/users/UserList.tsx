import type { JSX } from 'react'

import type { ProfileWithAvatar } from '@repo/api-client/hooks/useProfile'

import { nameOf } from '@/lib/coach/clients'
import { cn } from '@/lib/utils'

export interface UserRow {
  profile: ProfileWithAvatar
  checkinText: string
}

export interface UserListProps {
  rows: readonly UserRow[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function UserList({ rows, selectedId, onSelect }: UserListProps): JSX.Element {
  return (
    <ul>
      {rows.map(({ profile, checkinText }) => {
        const isSelected = profile.id === selectedId
        return (
          <li
            key={profile.id}
            className="[contain-intrinsic-size:auto_5.125rem] [content-visibility:auto]"
          >
            <button
              type="button"
              onClick={() => onSelect(profile.id)}
              aria-current={isSelected ? 'true' : undefined}
              className={cn(
                'block w-full px-5 py-2.5 text-left',
                isSelected
                  ? 'bg-brand text-brand-fg'
                  : 'text-fg hover:bg-surface-sunken active:bg-surface-sunken'
              )}
            >
              <span className="block text-base leading-snug font-bold [overflow-wrap:anywhere]">
                {nameOf(profile)}
                {profile.is_active === false ? <span className="font-normal"> (pasif)</span> : null}
              </span>
              <span
                className={cn(
                  'block truncate text-sm',
                  isSelected ? 'text-brand-fg' : 'text-fg-muted'
                )}
                title={profile.email ?? undefined}
              >
                {profile.email}
              </span>
              <span className={cn('block text-sm', isSelected ? 'text-brand-fg' : 'text-fg-muted')}>
                {checkinText || '\u00a0'}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
