// Says that there is nothing here yet and, where possible, what to do about it. Without an icon
// it shows the thin mark, the only decorative motif.

import type { ReactNode } from 'react'

import { SarmalMark } from '@/components/brand/SarmalMark'

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-start gap-3 py-6">
      {icon ? (
        <span className="text-fg-muted" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <SarmalMark size={32} thin className="text-fg-muted" />
      )}
      <div className="max-w-prose space-y-1 text-base">
        <h3 className="font-bold text-fg">{title}</h3>
        {description ? <p className="text-fg-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
