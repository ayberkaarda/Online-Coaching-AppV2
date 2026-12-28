// One message at a time, readable from anywhere. It backs the `Notifier` port of
// `@repo/api-client`, so hooks report their result without knowing about React Native.

import { useSyncExternalStore } from 'react'

import type { Notifier } from '@repo/api-client/notify'

export type ToastTone = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  message: string
}

/** Errors stay longer: they have to be read, a confirmation only has to be seen. */
export const TOAST_MS: Record<ToastTone, number> = { success: 3000, info: 4000, error: 7000 }

let current: Toast | null = null
let nextId = 1
const listeners = new Set<() => void>()

function publish(toast: Toast | null): void {
  current = toast
  for (const listener of listeners) listener()
}

function show(tone: ToastTone, message: string): void {
  publish({ id: nextId++, tone, message })
}

export function dismissToast(id: number): void {
  if (current?.id === id) publish(null)
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => null
  )
}

/** Module constant on purpose: hooks keep it in dependency arrays. */
export const toastNotifier: Notifier = {
  success: (message) => show('success', message),
  error: (message) => show('error', message),
  info: (message) => show('info', message),
}
