import type { JSX } from 'react'

import { buttonOutline, buttonPrimary } from '@/components/ui'
import { cn } from '@/lib/utils'

export interface SaveBarProps {
  label: string
  /** False until the saved plan is known; an empty table must not replace a filled one. */
  isReady: boolean
  isDirty: boolean
  isSaving: boolean
  onSave: () => void
  /** Goes back to what the client has now. */
  onDiscard: () => void
}

/** Follows the screen while there is something to save, so a long plan is saved from anywhere. */
export function SaveBar({
  label,
  isReady,
  isDirty,
  isSaving,
  onSave,
  onDiscard,
}: SaveBarProps): JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border bg-canvas py-3',
        isDirty && 'sticky bottom-0 z-10 max-md:bottom-[calc(3.5rem+env(safe-area-inset-bottom))]'
      )}
    >
      <button
        type="button"
        onClick={onSave}
        disabled={isSaving || !isReady}
        aria-busy={isSaving}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        {label}
      </button>
      {isDirty ? (
        <button
          type="button"
          onClick={onDiscard}
          disabled={isSaving}
          className={`${buttonOutline} max-sm:w-full`}
        >
          Değişikliklerden vazgeç
        </button>
      ) : null}
      <p role="status" className="text-sm text-fg-muted">
        {isDirty ? 'Kaydedilmemiş değişiklik var.' : ''}
      </p>
    </div>
  )
}
