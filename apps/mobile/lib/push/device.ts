// Web and server rendering: there is no push. Metro picks `device.native.ts` on phones.

import type { Database } from '@repo/types'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { PushStatus } from './rules'

type Client = SupabaseClient<Database>

export async function readPushStatus(): Promise<PushStatus> {
  return 'unavailable'
}

export async function enablePush(_client: Client): Promise<PushStatus> {
  return 'unavailable'
}

export async function disablePush(_client: Client): Promise<PushStatus> {
  return 'unavailable'
}

export async function refreshPushToken(_client: Client): Promise<void> {}

export async function forgetPushToken(_client: Client): Promise<void> {}

export async function clearNotifications(): Promise<void> {}

export function onPushOpened(_open: (data: unknown) => void): () => void {
  return () => undefined
}
