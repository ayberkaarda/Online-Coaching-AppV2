import { useSignOut } from '@repo/api-client'
import { useSupabaseClient } from '@repo/api-client/context'
import { useNotifier } from '@repo/api-client/notify'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'

import { useCurrentUserId } from '../useCurrentUserId'
import {
  clearNotifications,
  disablePush,
  enablePush,
  forgetPushToken,
  onPushOpened,
  readPushStatus,
  refreshPushToken,
} from './device'
import { pushRoute, signOutInOrder } from './rules'

const STATUS_KEY = ['push-status'] as const

/** Whether notifications are on, and the switch. Asking happens only through `enable`. */
export function usePush() {
  const supabase = useSupabaseClient()
  const notify = useNotifier()
  const queryClient = useQueryClient()
  const status = useQuery({ queryKey: STATUS_KEY, queryFn: readPushStatus, staleTime: 0 })

  const change = useMutation({
    mutationFn: (on: boolean) => (on ? enablePush(supabase) : disablePush(supabase)),
    onSuccess: (next) => queryClient.setQueryData(STATUS_KEY, next),
    onError: () => {
      notify.error('Bildirim ayarı kaydedilemedi. Bağlantını kontrol et, sonra yeniden dene.')
      void queryClient.invalidateQueries({ queryKey: STATUS_KEY })
    },
  })

  return {
    status: status.data ?? 'unavailable',
    pending: change.isPending,
    enable: () => change.mutate(true),
    disable: () => change.mutate(false),
  }
}

/** Mounted once the gate has let a role in: registers an allowed phone and routes taps. */
export function usePushSession(role: 'client' | 'coach' | null): void {
  const supabase = useSupabaseClient()
  const router = useRouter()
  const userId = useCurrentUserId()

  useEffect(() => {
    if (!role || !userId) return
    // Best effort: a failed refresh leaves the last registered token in place.
    refreshPushToken(supabase).catch(() => undefined)
    return onPushOpened((data) => {
      const route = pushRoute(data, role, userId)
      if (route) router.navigate(route)
    })
  }, [role, userId, supabase, router])
}

/** Sign-out for phones: the push token goes first, then the shared `useSignOut`. */
export function useSignOutWithPush() {
  const supabase = useSupabaseClient()
  const signOut = useSignOut()
  return useMutation({
    mutationFn: () =>
      signOutInOrder(
        () => forgetPushToken(supabase),
        async () => {
          await clearNotifications().catch(() => undefined)
          await signOut.mutateAsync()
        }
      ),
  })
}
