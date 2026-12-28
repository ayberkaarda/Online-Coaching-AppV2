'use client'

// One warning before typed work is thrown away: closing the page, and changing the client or
// the tab. An editor reports whether it holds unsaved text; the navigation asks first.

import { useEffect } from 'react'

const dirtyEditors = new Set<string>()

/**
 * True when it is fine to leave: nothing unsaved, or the user agreed to lose it. `kept` names
 * an editor that survives this particular step.
 */
export function confirmLeave(kept?: string): boolean {
  return (
    [...dirtyEditors].every((id) => id === kept) ||
    window.confirm('Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?')
  )
}

export function useUnsavedWarning(id: string, isDirty: boolean): void {
  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => event.preventDefault()
    dirtyEditors.add(id)
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      dirtyEditors.delete(id)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [id, isDirty])
}
