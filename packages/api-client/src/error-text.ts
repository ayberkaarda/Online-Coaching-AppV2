// What a person reads when something fails. Database, auth and storage errors are written for
// developers ("new row violates row-level security policy"), so they never reach the screen:
// known cases get a plain sentence, everything else a general one, and the detail goes to the log.

import { logger } from '@repo/logger'

import { ApiError } from './api/client'
import type { Notifier } from './notify'
import { UploadValidationError } from './upload-validation'

/** An error whose message was written for the user and can be shown as it is. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserFacingError'
    // Subclasses of Error need this to keep working with `instanceof`.
    Object.setPrototypeOf(this, UserFacingError.prototype)
  }
}

const UNKNOWN = 'Biraz sonra yeniden dene.'
const OFFLINE = 'İnternet bağlantını kontrol edip yeniden dene.'
const SIGNED_OUT = 'Oturumun sona ermiş. Yeniden giriş yap.'
const TOO_MANY = 'Çok fazla deneme yapıldı. Birkaç dakika sonra yeniden dene.'

/** Postgres, PostgREST and auth error codes. */
const BY_CODE: Record<string, string> = {
  '42501': 'Bu işlem için yetkin yok.',
  '23505': 'Bu kayıt zaten var.',
  '23503': 'Bağlı olduğu kayıt artık yok. Sayfayı yenile.',
  '23514': 'Girilen değerlerden biri kabul edilmedi. Alanları kontrol et.',
  '22P02': 'Girilen değerlerden biri kabul edilmedi. Alanları kontrol et.',
  '22003': 'Girilen sayı izin verilen aralığın dışında.',
  // Raised by our own functions when the plan changed under an open editor.
  '55000': 'Program bu arada değişti. Sayfayı yenileyip güncel programı düzenle.',
  P0002: 'Kayıt bu arada değişti. Sayfayı yenileyip yeniden dene.',
  PGRST116: 'Kayıt bulunamadı. Sayfayı yenile.',
  PGRST301: SIGNED_OUT,
  PGRST303: SIGNED_OUT,
  session_not_found: SIGNED_OUT,
  session_expired: SIGNED_OUT,
  refresh_token_not_found: SIGNED_OUT,
  invalid_credentials: 'E-posta veya şifre hatalı.',
  captcha_failed: 'Güvenlik doğrulaması tamamlanamadı. Yeniden dene.',
  same_password: 'Yeni şifre eskisiyle aynı olamaz.',
  weak_password: 'Bu şifre yeterince güçlü değil. Daha uzun ya da daha karışık bir şifre seç.',
  mfa_verification_failed: 'Kod yanlış ya da süresi dolmuş. Uygulamadaki yeni kodu gir.',
  mfa_challenge_expired: 'Kodun süresi doldu. Uygulamadaki yeni kodu gir.',
  over_request_rate_limit: TOO_MANY,
  over_email_send_rate_limit: TOO_MANY,
}

const CAPTCHA_MESSAGE = /captcha/i

/** For errors that carry no code, or that lost it on the way. Texts of the libraries we use. */
const BY_MESSAGE: readonly (readonly [RegExp, string])[] = [
  [/failed to fetch|network ?(request|error)|load failed|fetch failed|timed? ?out/i, OFFLINE],
  [/jwt|session missing|session not found|refresh token/i, SIGNED_OUT],
  [/row-level security|permission denied|insufficient/i, BY_CODE['42501'] as string],
  [CAPTCHA_MESSAGE, BY_CODE.captcha_failed as string],
  [/invalid login credentials/i, BY_CODE.invalid_credentials as string],
  [/should be different from the old/i, BY_CODE.same_password as string],
  [/password should|weak password/i, BY_CODE.weak_password as string],
  [/invalid totp|invalid code/i, BY_CODE.mfa_verification_failed as string],
  [/challenge.*expired/i, BY_CODE.mfa_challenge_expired as string],
  [/rate limit|too many requests/i, TOO_MANY],
  [/maximum allowed size|payload too large/i, 'Dosya 5 MB sınırını aşıyor.'],
  [/mime type/i, 'Bu dosya türü desteklenmiyor. JPEG, PNG, WEBP ya da AVIF seç.'],
]

function codeOf(error: Error): string | undefined {
  const { code } = error as Error & { code?: unknown }
  return typeof code === 'string' ? code : undefined
}

/**
 * The auth server wants a captcha token, did not accept the one it got, or could not check it.
 * The last case has no code of its own: a 500 with "captcha verification process failed".
 */
export function isCaptchaError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return codeOf(error) === 'captcha_failed' || CAPTCHA_MESSAGE.test(error.message)
}

/** One or two plain sentences about what went wrong. Never the raw message of a library. */
export function describeError(error: unknown): string {
  if (error instanceof UserFacingError || error instanceof UploadValidationError) {
    return error.message
  }
  // Our own routes answer in Turkish. `HTTP_ERROR` is the raw body of something in between.
  if (ApiError.isApiError(error)) return error.code === 'HTTP_ERROR' ? UNKNOWN : error.message
  if (!(error instanceof Error)) return UNKNOWN
  const known = BY_CODE[codeOf(error) ?? '']
  if (known) return known
  return BY_MESSAGE.find(([pattern]) => pattern.test(error.message))?.[1] ?? UNKNOWN
}

/** Tells the user that `what` failed, e.g. "Set kaydedilemedi", and logs the detail. */
export function reportFailure(notify: Notifier, what: string, error: unknown): void {
  // As text: the logger masks a key called `message`, because chat messages use it too.
  const detail = error instanceof Error ? error.message : String(error)
  logger.warn({ err: detail, code: error instanceof Error ? codeOf(error) : undefined }, what)
  notify.error(`${what}. ${describeError(error)}`)
}
