'use client'

// Edits of a plan or a target that are not saved yet, kept in memory per client. They live
// outside React on purpose: a look at another tab, client or section, by a link or by the
// browser's back button, never throws typed work away. An entry holds only the parts that
// were changed, so the rest always follows what the server has.

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

/** A complete value opened in an editor to look at, for example a program to approve. */
interface OpenedValue {
  readonly source: string
  readonly parts: Readonly<Record<string, unknown>>
}

interface DraftEntry {
  /** What was opened. Not an edit: it lies between the saved value and the edits. */
  readonly opened: OpenedValue | null
  /** Only the parts the user changed. */
  readonly patch: Readonly<Record<string, unknown>>
  /** The patch says something else than what lies below it. */
  readonly isEdited: boolean
}

const entries = new Map<string, DraftEntry>()
const listeners = new Set<() => void>()
/** Keys with a save on its way, so a second press does not send twice. */
const saving = new Set<string>()

function notify(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setEntry(key: string, entry: DraftEntry | null): void {
  if (entry && (entry.opened !== null || Object.keys(entry.patch).length > 0)) {
    entries.set(key, entry)
  } else if (!entries.delete(key)) return
  notify()
}

const partsOf = (value: object): Record<string, unknown> => ({ ...value })

const isIdentical = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Typed work would be lost. Something that was only opened to look at does not count. */
export const hasDrafts = (): boolean => [...entries.values()].some((entry) => entry.isEdited)

/** The opened value has been dealt with. The edits made on top of it stay. */
export function releaseSource(source: string): void {
  for (const [key, entry] of [...entries]) {
    if (entry.opened?.source === source) setEntry(key, { ...entry, opened: null })
  }
}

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
  refetch: () => Promise<{ isError: boolean; data: T | undefined }>
  /** Compares one part of the value. */
  isSame: (a: T[keyof T], b: T[keyof T]) => boolean
  /** Keeps the edits when the editor closes. Otherwise they go with it. */
  keep: boolean
}

export interface ServerDraft<T> {
  /** The saved value with the edits on top; undefined until the saved value is known. */
  value: T | undefined
  /** The value on screen differs from the saved one. */
  isDirty: boolean
  /** The user changed something, no matter what was opened below it. */
  isEdited: boolean
  source: string | null
  /** Changes some parts. Returns false while the saved value is unknown: nothing to change. */
  change: (patch: (current: T) => Partial<T>) => boolean
  /** Takes a complete value as the user's edit. */
  replace: (value: T) => void
  /** Shows a complete value that is not an edit; `source` names it for `releaseSource`. */
  open: (value: T, source: string) => void
  discard: () => void
  /**
   * Saves what is on screen and then drops the edits. The whole value is written, so it first
   * looks whether somebody else saved in the meantime. Then nothing is sent and the newer
   * value is shown below the edits. False when nothing was saved.
   */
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

  /** What lies below the edits. */
  const baseOf = (current: DraftEntry | undefined): T | undefined =>
    saved ? { ...saved, ...(current?.opened?.parts as Partial<T> | undefined) } : undefined

  const differs = (parts: Readonly<Record<string, unknown>>, from: T | undefined): boolean =>
    Object.entries(parts).some(
      ([part, edited]) => !from || !isSame(edited as T[keyof T], from[part as keyof T])
    )

  /** Keeps the parts that are not the same as below them. */
  const editsOn = (
    base: T | undefined,
    parts: Readonly<Record<string, unknown>>
  ): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(parts).filter(
        ([part, edited]) => !isIdentical(edited, base?.[part as keyof T])
      )
    )

  const base = baseOf(entry)
  const value = base ? { ...base, ...(entry?.patch as Partial<T> | undefined) } : undefined
  const isEdited = entry !== undefined && differs(entry.patch, base)

  // The value below the edits can change after them, so the stored answer follows it.
  useEffect(() => {
    const current = entries.get(key)
    if (saved && current && current === entry && current.isEdited !== isEdited) {
      setEntry(key, { ...current, isEdited })
    }
  }, [key, saved, entry, isEdited])

  return {
    value,
    isDirty: saved !== undefined && value !== undefined && differs(partsOf(value), saved),
    isEdited,
    source: entry?.opened?.source ?? null,
    change: (patch) => {
      // Read from the store, not from the render: two changes can come before the next one.
      const current = entries.get(key)
      const below = baseOf(current)
      if (!below) return false
      const now = { ...below, ...(current?.patch as Partial<T> | undefined) }
      const next = editsOn(below, { ...current?.patch, ...patch(now) })
      setEntry(key, {
        opened: current?.opened ?? null,
        patch: next,
        isEdited: differs(next, below),
      })
      return true
    },
    replace: (next) => {
      const patch = editsOn(saved, partsOf(next))
      setEntry(key, { opened: null, patch, isEdited: differs(patch, saved) })
    },
    open: (next, source) =>
      setEntry(key, { opened: { source, parts: partsOf(next) }, patch: {}, isEdited: false }),
    discard: () => setEntry(key, null),
    save: async (run) => {
      if (!value || !saved || saving.has(key)) return false
      saving.add(key)
      // The edits that go out now. Anything typed while this runs stays unsaved.
      const sent = entries.get(key)?.patch
      try {
        // An opened value replaces every part on purpose, whatever is saved now.
        if (!entry?.opened) {
          const latest = await refetch()
          if (latest.isError || !latest.data) {
            toast.error(
              'Kaydedilmedi: güncel hâli okunamadı. Bağlantını kontrol edip yeniden dene.'
            )
            return false
          }
          if (differs(partsOf(latest.data), saved)) {
            toast.info(
              'Kaydedilmedi: bu arada başka bir yerden değişti. Yeni hâline bak ve yeniden kaydet.'
            )
            return false
          }
        }
        try {
          await run(value)
        } catch {
          return false // The mutation has already told the user why; the edits stay.
        }
        // Only after the new value is here: without it the old text would flash up.
        const { isError } = await refetch()
        if (!isError && entries.get(key)?.patch === sent) setEntry(key, null)
        return true
      } finally {
        saving.delete(key)
      }
    },
  }
}
