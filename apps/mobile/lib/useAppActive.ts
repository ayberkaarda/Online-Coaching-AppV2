import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

function subscribe(listener: () => void): () => void {
  const subscription = AppState.addEventListener('change', listener)
  return () => subscription.remove()
}

/** False while the app is in the background, behind the lock screen or in the app switcher. */
export function useAppActive(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => AppState.currentState === 'active',
    () => true
  )
}
