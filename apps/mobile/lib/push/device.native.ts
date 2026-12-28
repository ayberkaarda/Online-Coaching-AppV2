// Push on a phone: permission, the device token and taps. `expo-notifications` is loaded only
// when a project id is configured; without one every function returns quietly.

import { registerPushToken, removePushToken } from '@repo/api-client/api/push-token'
import type { Database } from '@repo/types'
import type { SupabaseClient } from '@supabase/supabase-js'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

import { createPushRegistration } from './registration'
import type { PushStatus } from './rules'

type Client = SupabaseClient<Database>
type Notifications = typeof import('expo-notifications')

const PROJECT_ID = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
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

const registration = createPushRegistration<Client>({
  storage: {
    get: (key) => SecureStore.getItemAsync(key),
    set: (key, value) => SecureStore.setItemAsync(key, value),
    remove: (key) => SecureStore.deleteItemAsync(key),
  },
  async createToken() {
    const notifications = await load()
    if (!notifications) throw new Error('push: not configured')
    return (await notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID })).data
  },
  async retire() {
    await (await load())?.unregisterForNotificationsAsync()
  },
  register: (client, token) =>
    registerPushToken(client, token, Platform.OS === 'ios' ? 'ios' : 'android'),
  remove: removePushToken,
})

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
  await registration.register(client)
  await SecureStore.deleteItemAsync(OFF_KEY)
  return 'on'
}

export async function disablePush(client: Client): Promise<PushStatus> {
  await SecureStore.setItemAsync(OFF_KEY, '1')
  await forgetPushToken(client)
  return 'off'
}

/**
 * Runs when a session starts: first removes tokens an earlier session could not, then registers
 * an allowed phone again, because tokens change. Never asks.
 */
export async function refreshPushToken(client: Client): Promise<void> {
  if (!PROJECT_ID) return
  await registration.cleanUp(client).catch(() => undefined)
  if ((await readPushStatus()) === 'on') await registration.register(client)
}

/** Stops messages to this phone. Needs a session to reach the server, but works without. */
export async function forgetPushToken(client: Client): Promise<void> {
  if (PROJECT_ID) await registration.forget(client)
}

/** Takes what was delivered for this account off the phone, and the tap that is remembered. */
export async function clearNotifications(): Promise<void> {
  const notifications = await load()
  if (!notifications) return
  notifications.clearLastNotificationResponse()
  await notifications.dismissAllNotificationsAsync()
}

/** Reports the data of tapped notifications, including the one that started the app. */
export function onPushOpened(open: (data: unknown) => void): () => void {
  let cancelled = false
  let remove: (() => void) | undefined
  void load()?.then((notifications) => {
    if (cancelled) return
    const handle = (response: import('expo-notifications').NotificationResponse) => {
      // Handled once: otherwise the next session would open it again.
      notifications.clearLastNotificationResponse()
      open(response.notification.request.content.data)
    }
    const first = notifications.getLastNotificationResponse()
    if (first) handle(first)
    const subscription = notifications.addNotificationResponseReceivedListener(handle)
    remove = () => subscription.remove()
  })
  return () => {
    cancelled = true
    remove?.()
  }
}
