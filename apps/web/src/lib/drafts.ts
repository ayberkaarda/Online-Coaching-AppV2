'use client'

// Edits of a plan or a target that are not saved yet, kept in memory per client. They live
// outside React on purpose: a look at another tab, client or section, by a link or by the
// browser's back button, never throws typed work away. An entry holds only the parts that
// were changed, so the rest always follows what the server has.

import { useCallback, useEffect, useSyncExternalStore } from 'react'

export interface DraftEntry {
  readonly patch: Readonly<Record<string, unknown>>
  /** Where a complete replacement came from, for example the id of a program to approve. */
  readonly source: string | null
}

const entries = new Map<string, DraftEntry>()
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setEntry(key: string, entry: DraftEntry | null): void {
  if (entry && (entry.source !== null || Object.keys(entry.patch).length > 0)) {
    entries.set(key, entry)
  } else if (!entries.delete(key)) return
  notify()
}

const isIdentical = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

export const hasDrafts = (): boolean => entries.size > 0

/** Another account must never see these. */
export function clearDrafts(): void {
  entries.clear()
  notify()
}

export interface ServerDraftOptions<T> {
  /** Names the thing being edited, including the client. */
  key: string
  /** What the server has, from the cache or fresh; undefined until it is known. */
  saved: T | undefined
  refetch: () => Promise<{ isError: boolean }>
  /** Compares one part of the value. */
  isSame: (a: T[keyof T], b: T[keyof T]) => boolean
  /** Keeps the edits when the editor closes. Otherwise they go with it. */
  keep: boolean
}

export interface ServerDraft<T> {
  /** The saved value with the edits on top; undefined until the saved value is known. */
  value: T | undefined
  isDirty: boolean
  source: string | null
  /** Changes some parts. Returns false while the saved value is unknown: nothing to change. */
  change: (patch: (current: T) => Partial<T>) => boolean
  replace: (value: T, source?: string | null) => void
  discard: () => void
  /** Saves what is on screen and then drops the edits. False when that failed. */
  save: (run: (value: T) => Promise<unknown>) => Promise<boolean>
}

export function useServerDraft<T extends object>({
  key,
  saved,
  refetch,
  isSame,
  keep,
}: ServerDraftOptions<T>): ServerDraft<T> {
  const entry = useSyncExternalStore(
    subscribe,
    useCallback(() => entries.get(key), [key]),
    () => undefined
  )

  useEffect(() => {
    if (keep) return
    return () => setEntry(key, null)
  }, [key, keep])

  const merge = (current: DraftEntry | undefined): T | undefined =>
    saved ? { ...saved, ...(current?.patch as Partial<T> | undefined) } : undefined

  const value = merge(entry)

  return {
    value,
    isDirty:
      saved !== undefined &&
      Object.entries(entry?.patch ?? {}).some(
        ([part, edited]) => !isSame(edited as T[keyof T], saved[part as keyof T])
      ),
    source: entry?.source ?? null,
    change: (patch) => {
      // Read from the store, not from the render: two changes can come before the next one.
      const current = entries.get(key)
      const base = merge(current)
      if (!saved || !base) return false
      const next: Record<string, unknown> = { ...current?.patch, ...patch(base) }
      for (const part of Object.keys(next)) {
        if (isIdentical(next[part], saved[part as keyof T])) delete next[part]
      }
      setEntry(key, { patch: next, source: current?.source ?? null })
      return true
    },
    replace: (next, source = null) =>
      setEntry(key, { patch: { ...(next as Record<string, unknown>) }, source }),
    discard: () => setEntry(key, null),
    save: async (run) => {
      if (!value) return false
      const sent = entries.get(key)
      try {
        await run(value)
      } catch {
        return false // The mutation has already told the user why; the edits stay.
      }
      // Only after the new value is here: without it the old text would flash up.
      const { isError } = await refetch()
      if (!isError && entries.get(key) === sent) setEntry(key, null)
      return true
    },
  }
}
