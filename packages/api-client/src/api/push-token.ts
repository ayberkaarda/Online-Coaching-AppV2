// Push token registration for the mobile app. Plain functions, not hooks: sign-out has to
// remove the token before the session ends.

import type { Database } from '@repo/types'
import type { SupabaseClient } from '@supabase/supabase-js'

import { wrapSupabaseError } from '../query/supabase-error'

export type PushPlatform = 'ios' | 'android'

/** Registers this device for the signed-in user. Moves the token if another user had it. */
export async function registerPushToken(
  client: SupabaseClient<Database>,
  token: string,
  platform: PushPlatform
): Promise<void> {
  const { error } = await client.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
  })
  if (error) throw wrapSupabaseError(error, { table: 'device_push_tokens', op: 'upsert' })
}

/** Deletes this device's row. False when the signed-in user has no row with this token. */
export async function removePushToken(
  client: SupabaseClient<Database>,
  token: string
): Promise<boolean> {
  const { data, error } = await client
    .from('device_push_tokens')
    .delete()
    .eq('token', token)
    .select('id')
  if (error) throw wrapSupabaseError(error, { table: 'device_push_tokens', op: 'delete' })
  return data.length > 0
}
