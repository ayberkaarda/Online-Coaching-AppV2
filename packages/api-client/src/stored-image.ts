// Server-side check of an uploaded photo (B-028, B-059).
//
// The check in `upload-validation` runs on the device and is not a security boundary. After the
// upload the server reads the first bytes itself and leaves a stamp. The database accepts a row
// with a photo path only with that stamp, so skipping this call only makes the insert fail.

import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import type { Database } from '@repo/types'

import { ApiError, apiFetch } from './api/client'
import { useApiBaseUrl, useSupabaseClient } from './context'
import { UserFacingError } from './error-text'
import { removeStoredObject } from './storage'

/** Asks the server to check the file. If that fails, the file is removed and this throws. */
export async function verifyStoredImage(
  client: SupabaseClient<Database>,
  apiBaseUrl: string | null,
  bucket: string,
  path: string
): Promise<void> {
  try {
    if (apiBaseUrl === null) {
      throw new UserFacingError('Fotoğraf gönderimi bu uygulamada henüz ayarlanmamış.')
    }
    const {
      data: { session },
    } = await client.auth.getSession()
    if (!session?.access_token) {
      throw new UserFacingError('Oturumunuz sona ermiş. Lütfen tekrar giriş yapın.')
    }
    await apiFetch<{ ok: true; mime: string }>(`${apiBaseUrl}/api/attachments/verify`, {
      method: 'POST',
      json: { bucket, path },
      headers: { Authorization: `Bearer ${session.access_token}` },
    })
  } catch (error) {
    await removeStoredObject(client, bucket, path)
    // Both carry a text for the user, for example "Dosyanın içeriği türüyle uyuşmuyor."
    if (ApiError.isApiError(error) || error instanceof UserFacingError) throw error
    throw new UserFacingError('Fotoğraf doğrulanamadı. Lütfen tekrar deneyin.')
  }
}

export type VerifyStoredImage = (bucket: string, path: string) => Promise<void>

export function useVerifyStoredImage(): VerifyStoredImage {
  const client = useSupabaseClient()
  const apiBaseUrl = useApiBaseUrl()
  return useCallback(
    (bucket, path) => verifyStoredImage(client, apiBaseUrl, bucket, path),
    [client, apiBaseUrl]
  )
}
