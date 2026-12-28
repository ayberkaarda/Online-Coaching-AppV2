// What reaches the user when something fails, and what must not.

import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@repo/api-client/api/client'
import { UserFacingError, describeError, reportFailure } from '@repo/api-client/error-text'
import { wrapSupabaseError } from '@repo/api-client/query/supabase-error'
import { UploadValidationError } from '@repo/api-client/upload-validation'
import { logger } from '@repo/logger'

describe('describeError', () => {
  it.each([
    [{ code: '42501', message: 'new row violates row-level security policy' }, /yetkin yok/],
    [{ code: '55000', message: 'Bu plan sürümü arşivlendi.' }, /Program bu arada değişti/],
    [{ code: 'P0002', message: 'Plan bu arada değişti' }, /bu arada değişti/],
    [{ code: '', message: 'TypeError: Failed to fetch' }, /İnternet bağlantını/],
    [{ code: 'PGRST301', message: 'JWT expired' }, /Oturumun sona ermiş/],
    [{ code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' }, /Kod yanlış/],
    [{ code: 'same_password', message: 'New password should be different' }, /eskisiyle aynı/],
    [{ code: 'XX000', message: 'cache lookup failed for type 1234' }, /^Biraz sonra yeniden dene/],
  ])('says %o in plain words', (error, expected) => {
    expect(describeError(wrapSupabaseError(error))).toMatch(expected)
  })

  it('recognises library texts that carry no code', () => {
    expect(describeError(new Error('Network request failed'))).toMatch(/İnternet bağlantını/)
    expect(describeError(new Error('Invalid login credentials'))).toMatch(/E-posta veya şifre/)
    expect(describeError(new Error('The object exceeded the maximum allowed size'))).toMatch(/5 MB/)
  })

  it('keeps messages that were written for the user', () => {
    expect(describeError(new UserFacingError('Kod 6 haneli olmalı.'))).toBe('Kod 6 haneli olmalı.')
    expect(describeError(new UploadValidationError('EMPTY', 'Dosya boş görünüyor.'))).toBe(
      'Dosya boş görünüyor.'
    )
    expect(describeError(new ApiError(429, 'RATE_LIMIT_EXCEEDED', 'Çok fazla istek.'))).toBe(
      'Çok fazla istek.'
    )
  })

  it('hides the raw body of an unknown server answer and anything that is not an error', () => {
    expect(describeError(new ApiError(502, 'HTTP_ERROR', '<html>Bad Gateway</html>'))).toBe(
      'Biraz sonra yeniden dene.'
    )
    expect(describeError('boom')).toBe('Biraz sonra yeniden dene.')
  })
})

describe('reportFailure', () => {
  it('shows the plain text and logs the detail', () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    const notify = { success: vi.fn(), error: vi.fn(), info: vi.fn() }

    reportFailure(
      notify,
      'Set kaydedilemedi',
      wrapSupabaseError({ code: '23514', message: 'violates check constraint "reps_chk"' })
    )

    expect(notify.error).toHaveBeenCalledWith(
      'Set kaydedilemedi. Girilen değerlerden biri kabul edilmedi. Alanları kontrol et.'
    )
    expect(warn).toHaveBeenCalledWith(
      { err: 'violates check constraint "reps_chk"', code: '23514' },
      'Set kaydedilemedi'
    )
    warn.mockRestore()
  })
})
