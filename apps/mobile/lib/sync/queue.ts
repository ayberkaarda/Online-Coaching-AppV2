// Transactional OUTBOX kuyruğu (expo-sqlite) — "İmza Dilimi" Tur 2 C4.
//
// ─────────────────────────────────────────────────────────────────────────────
// NEDEN GENERIC OUTBOX (ayna-tablo DEĞİL) — mimari karar
// ─────────────────────────────────────────────────────────────────────────────
// SQLite burada `workout_sessions`/`workout_logs`'un yerel bir KOPYASI (ayna)
// değildir; yalnızca "sunucuya gitmesi gereken mutasyonlar"ın FIFO bir günlüğüdür.
// Aktif oturum ekranı HER ZAMAN (online olsa bile) buraya yazar — tek yazma yolu;
// online tespiti YOK. Flusher (engine.ts + SyncEngine.tsx) online olduğunda
// kuyruğu iter. İki kod yolu (online/offline) BİLEREK yoktur.
//
// LWW yoktur: tek cihaz, güncelleme yok. Tek silme `delete_set`tir (son seti geri al) ve her
// zaman kendi `create_set`'inden SONRA kuyruğa girer. FIFO + `client_mutation_id`
// idempotency (C1 fonksiyonları zaten idempotent: session upsert onConflict id /
// log insert + 23505 no-op) çakışmayı gereksiz kılar.
//
// expo-sqlite SDK 57 SENKRON API'si (native, ana thread): `openDatabaseSync` +
// `execSync`/`runSync`/`getAllSync`/`getFirstSync`. Kuyruk işlemleri küçük ve
// hızlıdır; senkron API React dışı flush döngüsünü (engine) basitleştirir.
// DB tutamacı `./db` ARDINDAN gelir — PLATFORM AYRIMI (bkz. db.ts başlığı): web
// export'unun wa-sqlite.wasm bundling'ini kırmamak için gerçek SQLite yalnız
// native'de (`db.native.ts`) yüklenir; bu dosya `expo-sqlite`'ı DOĞRUDAN import ETMEZ.

import { getSyncDb } from './db'

/** Kuyruğa yazılabilen mutasyon türleri — C1'in saf fonksiyonlarına eşlenir. */
export type SyncOp = 'create_session' | 'create_set' | 'delete_set' | 'complete_session'

/** `sync_queue` satırının aynen okunmuş hâli (SELECT *). */
export interface QueueItem {
  id: number
  op: SyncOp
  /** İlgili C1 fonksiyonunun girdi objesi — `JSON.stringify` ile saklanır. */
  payload: string
  client_mutation_id: string | null
  status: string
  attempt_count: number
  created_at: string
  client_id: string
  /** Workout the item belongs to. Null only for items of an older app version without one. */
  session_id: string | null
}

export interface QueueScope {
  clientId: string
  sessionId: string
}

// Items are sent with the session of whoever is signed in. On a shared phone the items of
// another account have to wait until that account signs in again.
let owner: string | null = null

export function setQueueOwner(clientId: string | null): void {
  owner = clientId
}

export const queueOwner = (): string | null => owner

// Never true for an item without an owner, nor while nobody is signed in (`= NULL`).
const MINE = `status = 'pending' AND client_id = ?`

/**
 * Kuyruk tablosunu oluşturur — İDEMPOTENT (`IF NOT EXISTS`). Uygulama/oturum
 * açılışında (SyncEngine mount) çağrılır; her çağrıda güvenle tekrarlanabilir.
 */
export function initQueue(): void {
  getSyncDb().execSync(
    `CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op TEXT NOT NULL,
      payload TEXT NOT NULL,
      client_mutation_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      attempt_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      client_id TEXT,
      session_id TEXT
    );`
  )
  // Tables created by an older app version.
  const columns = getSyncDb().getAllSync<{ name: string }>('PRAGMA table_info(sync_queue);')
  for (const name of ['client_id', 'session_id']) {
    if (columns.length > 0 && !columns.some((column) => column.name === name)) {
      getSyncDb().execSync(`ALTER TABLE sync_queue ADD COLUMN ${name} TEXT;`)
    }
  }
  adoptOldItems()
  // Older app versions kept sent items. They are only needed to find the owners above.
  getSyncDb().execSync(`DELETE FROM sync_queue WHERE status = 'synced';`)
}

interface OldItem {
  id: number
  op: SyncOp
  payload: string
  status: string
  client_id: string | null
}

function idsOf(item: OldItem): { clientId: string | null; sessionId: string | null } {
  try {
    const payload = JSON.parse(item.payload) as Record<string, unknown>
    const isSession = item.op === 'create_session' || item.op === 'complete_session'
    const text = (value: unknown) => (typeof value === 'string' ? value : null)
    return {
      clientId: text(payload.client_id),
      sessionId: text(isSession ? payload.id : payload.session_id),
    }
  } catch {
    return { clientId: null, sessionId: null }
  }
}

/**
 * An older app version did not store whose items these are. The payload names the client, except
 * for "workout finished", which is matched through the other items of the same workout (older
 * versions kept sent items). An item that cannot be matched keeps no owner and is never sent:
 * sending it under the wrong account would lose it.
 */
function adoptOldItems(): void {
  const db = getSyncDb()
  const orphans = db.getAllSync<OldItem>(
    `SELECT id, op, payload, status, client_id FROM sync_queue
     WHERE status = 'pending' AND client_id IS NULL;`
  )
  if (orphans.length === 0) return
  const owners = new Map<string, string>()
  for (const item of db.getAllSync<OldItem>(
    'SELECT id, op, payload, status, client_id FROM sync_queue;'
  )) {
    const ids = idsOf(item)
    const clientId = item.client_id ?? ids.clientId
    if (ids.sessionId && clientId) owners.set(ids.sessionId, clientId)
  }
  db.withTransactionSync(() => {
    for (const item of orphans) {
      const { clientId, sessionId } = idsOf(item)
      const found = clientId ?? (sessionId ? owners.get(sessionId) : undefined)
      if (!found) continue
      db.runSync(
        'UPDATE sync_queue SET client_id = ?, session_id = ? WHERE id = ?;',
        found,
        sessionId,
        item.id
      )
    }
  })
}

/**
 * Bir mutasyonu kuyruğa EKLER (`status='pending'`). `payload` JSON'a çevrilir.
 * `id` AUTOINCREMENT olduğu için ekleme sırası = FIFO sırası garantidir.
 */
export function enqueue(
  op: SyncOp,
  payload: object,
  scope: QueueScope,
  clientMutationId?: string | null
): void {
  getSyncDb().runSync(
    `INSERT INTO sync_queue (op, payload, client_mutation_id, status, attempt_count, created_at, client_id, session_id)
     VALUES (?, ?, ?, 'pending', 0, ?, ?, ?);`,
    op,
    JSON.stringify(payload),
    clientMutationId ?? null,
    new Date().toISOString(),
    scope.clientId,
    scope.sessionId
  )
}

/**
 * Bekleyen tüm öğeler, **id ASC = FIFO**. `create_session` her zaman ilgili
 * `create_set`'lerden ÖNCE eklendiği için FK sırası kendiliğinden korunur.
 */
export function pendingItems(): QueueItem[] {
  return getSyncDb().getAllSync<QueueItem>(
    `SELECT id, op, payload, client_mutation_id, status, attempt_count, created_at, client_id, session_id
     FROM sync_queue WHERE ${MINE} ORDER BY id ASC;`,
    owner
  )
}

/** The server has the item, so the phone does not keep a copy of it. */
export function markSynced(id: number): void {
  getSyncDb().runSync('DELETE FROM sync_queue WHERE id = ?;', id)
}

/**
 * Deneme başarısız — sayacı artırır ama öğe HÂLÂ `pending` kalır (retry). FIFO
 * korunur: engine ilk hatada durur, öğe sıradaki flush'ta baştan denenir.
 */
export function markFailed(id: number): void {
  getSyncDb().runSync(`UPDATE sync_queue SET attempt_count = attempt_count + 1 WHERE id = ?;`, id)
}

/** Bekleyen öğe sayısı — rozet (`usePendingSyncCount`) kaynağı. */
export function pendingCount(): number {
  const row = getSyncDb().getFirstSync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM sync_queue WHERE ${MINE};`,
    owner
  )
  return row?.count ?? 0
}
