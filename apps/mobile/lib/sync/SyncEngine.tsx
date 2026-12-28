// Outbox motorunun REACT sürücüsü — "İmza Dilimi" Tur 2 C4.
//
// Providers ağacında (QueryClientProvider içinde, supabase erişimi için) bir kez
// mount edilir; hiçbir şey RENDER ETMEZ (null). Görevleri:
//   • Mount'ta `initQueue()` + ilk flush (CRASH RECOVERY: önceki oturumdan kalan
//     pending create_session/create_set/complete_session bu ilk flush'ta drenajlanır).
//   • `AppState` 'active' (foreground'a dönüş) → backoff sıfırla + flush.
//   • `requestFlush()` (enqueue sonrası / rozete dokunma) → hemen flush.
//   • pending>0 kaldıkça EXPONENTIAL BACKOFF ile retry (2s,4s,…,60s tavan).
// Online tespiti YOK (NetInfo yok): flush = dene → hata → backoff → foreground /
// manuel tetikleyici. C1 fonksiyonları idempotent olduğu için tekrar denemeler
// güvenlidir.

import {
  completeWorkoutSession,
  deleteWorkoutSet,
  insertWorkoutSession,
  insertWorkoutSetIdempotent,
  type CompleteWorkoutSessionInput,
  type DeleteWorkoutSetInput,
  type WorkoutLogInsert,
  type WorkoutSessionInsert,
} from '@repo/api-client/api/workout-session'
import { useSupabaseClient } from '@repo/api-client/context'
import { queryKeyRoots } from '@repo/api-client/query/keys'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { AppState, type AppStateStatus } from 'react-native'

import { useCurrentUserId } from '../useCurrentUserId'
import { openWorkouts } from '../workout/activeWorkout'
import { flushQueue, type OpHandlers } from './engine'
import {
  initQueue,
  markFailed,
  markSynced,
  pendingCount,
  pendingItems,
  queueOwner,
  setQueueOwner,
} from './queue'
import { onFlushRequest, refreshPendingCount } from './syncStore'

const BACKOFF_BASE_MS = 2000
const BACKOFF_MAX_MS = 60000

/** op→C1-fonksiyon eşlemesi (AC-2.4: supabase.from motor içinde YOK, C1'de). */
const opHandlers: OpHandlers = {
  create_session: (supabase, payload) =>
    insertWorkoutSession(supabase, payload as WorkoutSessionInsert),
  create_set: (supabase, payload) =>
    insertWorkoutSetIdempotent(supabase, payload as WorkoutLogInsert),
  delete_set: (supabase, payload) => deleteWorkoutSet(supabase, payload as DeleteWorkoutSetInput),
  complete_session: (supabase, payload) =>
    completeWorkoutSession(supabase, payload as CompleteWorkoutSessionInput),
}

export function SyncEngine(): null {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()
  const userId = useCurrentUserId()

  // Yeniden render'a karşı sabit tutulacak zamanlayıcı/kilit/backoff durumu.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const attemptRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    // Per account: a request of the previous one that still hangs must not hold back this one.
    let flushing = false

    function clearTimer(): void {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    function scheduleRetry(): void {
      clearTimer()
      const delay = Math.min(BACKOFF_BASE_MS * 2 ** attemptRef.current, BACKOFF_MAX_MS)
      attemptRef.current += 1
      timerRef.current = setTimeout(() => {
        void runFlush()
      }, delay)
    }

    async function runFlush(): Promise<void> {
      if (cancelled || flushing) return
      if (pendingCount() === 0) {
        clearTimer()
        attemptRef.current = 0
        refreshPendingCount()
        return
      }
      flushing = true
      let failed = true
      try {
        const result = await flushQueue(supabase, {
          owner: () => (cancelled ? null : queueOwner()),
          pendingItems,
          markSynced,
          markFailed,
          handlers: opHandlers,
        })
        refreshPendingCount()
        if (cancelled) return
        if (result.synced > 0) {
          // The screens read finished workouts and past sets from the server.
          void queryClient.invalidateQueries({ queryKey: queryKeyRoots.workoutLogs })
          void queryClient.invalidateQueries({ queryKey: queryKeyRoots.workoutSessions })
        }
        if (result.failed || result.remaining > 0) {
          scheduleRetry() // hâlâ pending → backoff ile yeniden dene
        } else {
          clearTimer()
          attemptRef.current = 0
        }
        failed = result.failed
      } finally {
        flushing = false
      }
      // Items added while this flush was running were skipped by `flushing`; send them now
      // instead of waiting for the next tap or the next return to the foreground.
      if (!failed && pendingCount() > 0) void runFlush()
    }

    /** Dış tetikleyici (enqueue / rozet): backoff'u sıfırla, hemen dene. */
    function flushNow(): void {
      attemptRef.current = 0
      void runFlush()
    }

    // 1) Mount: tabloyu kur, sayacı tazele, ilk flush (crash recovery drenajı).
    initQueue()
    setQueueOwner(userId ?? null)
    openWorkouts(userId ?? null)
    refreshPendingCount()
    flushNow()

    // 2) Foreground'a dönüşte flush (online olma ihtimali en yüksek an).
    const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') flushNow()
    })

    // 3) enqueue sonrası / rozete dokunma → hemen flush.
    const unregister = onFlushRequest(flushNow)

    return () => {
      cancelled = true
      clearTimer()
      appStateSub.remove()
      unregister()
    }
  }, [supabase, queryClient, userId])

  return null
}
