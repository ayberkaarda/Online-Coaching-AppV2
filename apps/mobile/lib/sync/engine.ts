// Outbox FLUSH motoru — saf, React'siz, test edilebilir. "İmza Dilimi" Tur 2 C4.
//
// ─────────────────────────────────────────────────────────────────────────────
// AC-2.4 KANITI: burada `supabase.from(`/`supabase.rpc(` YOKTUR
// ─────────────────────────────────────────────────────────────────────────────
// Motor kendi Supabase erişimini KURMAZ; C1'in dışa açık saf fonksiyonlarını
// (`insertWorkoutSession` vb.) çağıran HANDLER'ları enjekte alır. `supabase.from`
// yalnızca `packages/api-client` içinde geçer (AC-2.4). Handler eşlemesi (op→fn)
// enjekte edildiği için bu modül api-client'ı RUNTIME'da import etmez — yalnızca
// tip import'ları (derlemede silinir), böylece bu dosya native/expo-sqlite yükü
// olmadan Node'da unit test edilebilir.
//
// FIFO, two kinds of failure:
//   * No answer (offline, timeout, expired session): stop, everything would fail the same way.
//   * The database refused the item: skip the rest of THAT workout, because its items depend
//     on each other, and go on with the next workout. One bad item must not hold back
//     everything logged after it.
// Either way the item stays pending and is tried again on the next flush.
//
// The client sends with the session of whoever is signed in at that moment, so the account is
// checked before every item. When it changed, the flush ends; the rest waits for its owner.

import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@repo/types'

import type { QueueItem, SyncOp } from './queue'

/** Bir op'u işleyen fonksiyon — payload çözülmüş (parse edilmiş) hâlde alır. */
export type OpHandler = (supabase: SupabaseClient<Database>, payload: unknown) => Promise<unknown>

/** op→handler saf eşlemesi. SyncEngine.tsx gerçek C1 fonksiyonlarını enjekte eder. */
export type OpHandlers = Record<SyncOp, OpHandler>

/**
 * TEK bir kuyruk öğesini işler: op'a göre handler seç, payload'u JSON.parse et,
 * çağır. Saf ve mock'lanabilir — op→fn eşlemesinin doğruluğu burada test edilir.
 */
export async function dispatchItem(
  supabase: SupabaseClient<Database>,
  item: Pick<QueueItem, 'op' | 'payload'>,
  handlers: OpHandlers
): Promise<void> {
  const handler = handlers[item.op]
  if (!handler) throw new Error(`Bilinmeyen sync op: ${String(item.op)}`)
  await handler(supabase, JSON.parse(item.payload))
}

/**
 * The plan row of a set is gone: the coach removed that exercise while the phone was offline.
 * Both the foreign key and the ownership trigger answer 23503 and name the column. A missing
 * session is also 23503, but does not name it and must keep failing.
 */
function isMissingPlanRow(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { code, message } = error as { code?: unknown; message?: unknown }
  return code === '23503' && typeof message === 'string' && message.includes('plan_exercise_id')
}

/**
 * Sends one item. A set whose plan row no longer exists is sent again without the link: the
 * exercise name is stored on the set itself, so nothing the client did is lost, and the items
 * behind it are not blocked for good. If that second attempt fails, the item stays pending.
 */
async function sendItem(
  supabase: SupabaseClient<Database>,
  item: QueueItem,
  handlers: OpHandlers
): Promise<void> {
  try {
    await dispatchItem(supabase, item, handlers)
  } catch (error) {
    if (item.op !== 'create_set' || !isMissingPlanRow(error)) throw error
    const row = JSON.parse(item.payload) as Record<string, unknown>
    if (row.plan_exercise_id === null || row.plan_exercise_id === undefined) throw error
    const payload = JSON.stringify({ ...row, plan_exercise_id: null })
    await dispatchItem(supabase, { op: item.op, payload }, handlers)
  }
}

/** SQLSTATE classes that mean "this data is refused", not "try again later". */
function isRefused(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' && /^(22|23|42|55|P0)[0-9A-Z]{3}$/.test(code)
}

/** `flushQueue`'nun enjekte bağımlılıkları — kuyruk deposu + handler eşlemesi. */
export interface FlushDeps {
  /** The account whose items may be sent now; `null` ends the flush. */
  owner: () => string | null
  pendingItems: () => QueueItem[]
  markSynced: (id: number) => void
  markFailed: (id: number) => void
  handlers: OpHandlers
}

export interface FlushResult {
  /** Bu turda başarıyla senkronlanan öğe sayısı. */
  synced: number
  /** Items that are still pending. */
  remaining: number
  /** True when at least one item could not be sent. */
  failed: boolean
}

/** Sends the pending items in order; see the top of the file for what a failure stops. */
export async function flushQueue(
  supabase: SupabaseClient<Database>,
  deps: FlushDeps
): Promise<FlushResult> {
  const owner = deps.owner()
  const items = deps.pendingItems()
  const blocked = new Set<string>()
  let synced = 0
  let failed = false
  for (const item of items) {
    if (owner === null || deps.owner() !== owner || item.client_id !== owner) break
    if (item.session_id !== null && blocked.has(item.session_id)) continue
    try {
      await sendItem(supabase, item, deps.handlers)
      deps.markSynced(item.id)
      synced += 1
    } catch (error) {
      deps.markFailed(item.id)
      failed = true
      if (item.session_id === null || !isRefused(error)) break
      blocked.add(item.session_id)
    }
  }
  return { synced, remaining: items.length - synced, failed }
}
