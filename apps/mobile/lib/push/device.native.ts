// Push on a phone: permission, the device token and taps. `expo-notifications` is loaded only
// when a project id is configured; without one every function returns quietly.

import { registerPushToken, removePushToken } from '@repo/api-client/api/push-token'
import type { Database } from '@repo/types'
import type { SupabaseClient } from '@supabase/supabase-js'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

import type { PushStatus } from './rules'

type Client = SupabaseClient<Database>
type Notifications = typeof import('expo-notifications')

const PROJECT_ID = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
/** The token this phone registered, needed to delete exactly that row on sign-out. */
const TOKEN_KEY = 'push.token'
/** Set when the client turned notifications off here; the system permission stays. */
const OFF_KEY = 'push.off'
/** Must match the channel the sender uses (docs/ops/push-notifications.md). */
const CHANNEL_ID = 'default'

let loading: Promise<Notifications> | null = null

function load(): Promise<Notifications> | null {
  if (!PROJECT_ID) return null
  loading ??= import('expo-notifications').then(async (notifications) => {
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    })
    if (Platform.OS === 'android') {
      // Android 13+ shows the permission prompt only when a channel exists.
      await notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Mesajlar ve bildirimler',
        importance: notifications.AndroidImportance.DEFAULT,
      })
    }
    return notifications
  })
  return loading
}

async function register(notifications: Notifications, client: Client): Promise<void> {
  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID })
  await registerPushToken(client, token, Platform.OS === 'ios' ? 'ios' : 'android')
  await SecureStore.setItemAsync(TOKEN_KEY, token)
}

export async function readPushStatus(): Promise<PushStatus> {
  const notifications = await load()
  if (!notifications) return 'unavailable'
  const permission = await notifications.getPermissionsAsync()
  if (!permission.granted) return permission.canAskAgain ? 'ask' : 'blocked'
  return (await SecureStore.getItemAsync(OFF_KEY)) ? 'off' : 'on'
}

export async function enablePush(client: Client): Promise<PushStatus> {
  const notifications = await load()
  if (!notifications) return 'unavailable'
  const permission = await notifications.requestPermissionsAsync()
  if (!permission.granted) return permission.canAskAgain ? 'ask' : 'blocked'
  await register(notifications, client)
  await SecureStore.deleteItemAsync(OFF_KEY)
  return 'on'
}

export async function disablePush(client: Client): Promise<PushStatus> {
  await SecureStore.setItemAsync(OFF_KEY, '1')
  await forgetPushToken(client)
  return 'off'
}

/** Tokens change; an allowed phone registers again when the app opens. Never asks. */
export async function refreshPushToken(client: Client): Promise<void> {
  if ((await readPushStatus()) !== 'on') return
  const notifications = await load()
  if (notifications) await register(notifications, client)
}

/** Deletes this phone's row. Needs a session. */
export async function forgetPushToken(client: Client): Promise<void> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY)
  if (!token) return
  await SecureStore.deleteItemAsync(TOKEN_KEY)
  try {
    await removePushToken(client, token)
  } catch (error) {
    // The row could not be deleted: retire the token itself, so it cannot reach this phone.
    const notifications = await load()
    await notifications?.unregisterForNotificationsAsync()
    throw error
  }
}

/** Reports taps, including the one that started the app. */
export function onPushOpened(open: (url: unknown) => void): () => void {
  let cancelled = false
  let remove: (() => void) | undefined
  void load()?.then((notifications) => {
    if (cancelled) return
    const first = notifications.getLastNotificationResponse()
    if (first) {
      notifications.clearLastNotificationResponse()
      open(first.notification.request.content.data?.url)
    }
    const subscription = notifications.addNotificationResponseReceivedListener((response) => {
      open(response.notification.request.content.data?.url)
    })
    remove = () => subscription.remove()
  })
  return () => {
    cancelled = true
    remove?.()
  }
}
