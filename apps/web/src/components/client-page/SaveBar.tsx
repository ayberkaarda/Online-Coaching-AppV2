import type { JSX } from 'react'

import { buttonPrimary } from '@/components/ui'

export interface SaveBarProps {
  label: string
  isDirty: boolean
  isSaving: boolean
  onSave: () => void
}

/** Stays in reach while a long plan is edited. */
export function SaveBar({ label, isDirty, isSaving, onSave }: SaveBarProps): JSX.Element {
  return (
    <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border bg-canvas py-3 max-md:bottom-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={onSave}
        disabled={isSaving}
        aria-busy={isSaving}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        {label}
      </button>
      <p role="status" className="text-sm text-fg-muted">
        {isDirty ? 'Kaydedilmemiş değişiklik var.' : ''}
      </p>
    </div>
  )
}
