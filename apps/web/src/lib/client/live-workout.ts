'use client'

// A running workout holds sets that are saved only at its end. It survives a change of section,
// because the home keeps it; leaving the home, signing out or closing the page would lose it.

import { useEffect } from 'react'

let hasUnsavedSets = false

/** True when nothing would be lost, or the client agreed to lose it. */
export function confirmLeavingWorkout(): boolean {
  return (
    !hasUnsavedSets ||
    window.confirm('Antrenmanın sürüyor. Çıkarsan yaptığın setler kaydedilmez. Çıkılsın mı?')
  )
}

export function useLiveWorkoutGuard(isActive: boolean): void {
  useEffect(() => {
    if (!isActive) return
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => event.preventDefault()
    hasUnsavedSets = true
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      hasUnsavedSets = false
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [isActive])
}
