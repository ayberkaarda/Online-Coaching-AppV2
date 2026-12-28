'use client'

// "Güvenlik" bölümü — TOTP çok faktörlü kimlik doğrulama (MFA) kaydı, seviye
// yükseltme (step-up) ve faktör yönetimi. `/profile#guvenlik` içinde render edilir.
//
// ─────────────────────────────────────────────────────────────────────────────
// BU BİLEŞEN BİR GÜVENLİK SINIRI DEĞİLDİR
// ─────────────────────────────────────────────────────────────────────────────
// Aşağıdaki üç dal ("kayıt", "seviye yükseltme", "faktör listesi") yalnızca doğru
// EKRANI göstermek içindir; yetkilendirme yapmaz. Gerçek sınır veritabanındaki
// RESTRICTIVE RLS politikasıdır (`mfa_aal2_gate`) — bkz.
// `packages/api-client/src/hooks/useMfa.ts` başlık yorumu ve
// `supabase/migrations/20260819120000_mfa_aal2_gate.sql`.

import type { JSX } from 'react'
import { useState } from 'react'

import {
  MFA_TOTP_CODE_LENGTH,
  emptyMfaStatus,
  isValidTotpCode,
  normalizeTotpCode,
  useEnrollTotp,
  useMfaStatus,
  useUnenrollFactor,
  useVerifyTotp,
} from '@repo/api-client'
import type { MfaStatus } from '@repo/api-client'
import type { Factor } from '@supabase/supabase-js'

import { AccountSection } from '@/components/account/AccountSection'
import { QueryState } from '@/components/ui'
import {
  buttonDanger,
  buttonDangerFilled,
  buttonOutline,
  buttonPrimary,
  field,
  fieldLabel,
} from '@/components/ui/controls'
import { formatDayMonth } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Secret'i panoya kopyalar; API yoksa/reddedilirse SESSİZCE yutar (jsdom'da da). */
async function copySecretToClipboard(secret: string): Promise<void> {
  try {
    await navigator.clipboard?.writeText(secret)
  } catch {
    // Panoya erişim yoksa (jsdom, izin reddi, HTTP bağlamı) sessizce yutulur:
    // secret zaten ekranda düz metin olarak duruyor, kullanıcı elle seçip kopyalayabilir.
  }
}

/** The six digit field with its button, for enrolment and for the second sign-in step. */
function CodeForm({
  id,
  factorId,
  submitLabel,
}: {
  id: string
  factorId: string
  submitLabel: string
}): JSX.Element {
  const verifyTotp = useVerifyTotp()
  const [code, setCode] = useState('')

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isValidTotpCode(code) || verifyTotp.isPending) return
        verifyTotp.mutate({ factorId, code }, { onSuccess: () => setCode('') })
      }}
    >
      <div className="w-full">
        <label htmlFor={id} className={fieldLabel}>
          Kimlik doğrulayıcı uygulamadaki 6 haneli kod
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={MFA_TOTP_CODE_LENGTH}
          value={code}
          onChange={(event) => setCode(normalizeTotpCode(event.target.value))}
          className={cn(field, 'max-w-48 font-mono tracking-[0.25em]')}
        />
      </div>
      <button
        type="submit"
        disabled={!isValidTotpCode(code) || verifyTotp.isPending}
        aria-busy={verifyTotp.isPending}
        className={buttonPrimary}
      >
        {verifyTotp.isPending ? 'Doğrulanıyor' : submitLabel}
      </button>
    </form>
  )
}

/** (a) No verified factor yet: start, scan the QR code or type the secret, confirm. */
function EnrollFlow(): JSX.Element {
  const enrollTotp = useEnrollTotp()
  const enrollment = enrollTotp.data

  if (!enrollment) {
    return (
      <div className="space-y-4">
        <p className="text-base text-fg">
          Şifrenin yanında telefonundaki bir kimlik doğrulayıcı uygulamanın kodu da istenir (Google
          Authenticator, 1Password, Authy gibi).
        </p>
        <button
          type="button"
          onClick={() => enrollTotp.mutate()}
          disabled={enrollTotp.isPending}
          aria-busy={enrollTotp.isPending}
          className={buttonPrimary}
        >
          {enrollTotp.isPending ? 'Kurulum başlatılıyor' : 'Kurulumu başlat'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start gap-5 sm:flex-row">
        {/* White in both themes: a phone camera needs a light quiet zone around the code. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrollment.qrDataUrl}
          alt="TOTP kurulum QR kodu"
          className="h-44 w-44 shrink-0 rounded-control border border-border bg-white p-2"
        />
        <div className="min-w-0 space-y-3">
          <p className="text-base text-fg">
            QR kodunu uygulamayla okut. Okutamıyorsan bu kodu elle gir.
          </p>
          <code className="block rounded-control bg-surface-sunken px-3 py-2 font-mono text-base break-all text-fg select-all">
            {enrollment.secret}
          </code>
          <button
            type="button"
            onClick={() => void copySecretToClipboard(enrollment.secret)}
            className={buttonOutline}
          >
            Kopyala
          </button>
        </div>
      </div>
      <p className="text-base text-fg">
        <strong>Bu kodu parola kasana kaydet.</strong> Telefonunu kaybedersen hesabına yalnızca
        bununla dönebilirsin. Güvenlik gereği kimse onu senin yerine sıfırlayamaz.
      </p>
      <CodeForm
        id="mfa-enroll-code"
        factorId={enrollment.factorId}
        submitLabel="Doğrula ve etkinleştir"
      />
    </div>
  )
}

/** (b) There is a factor but this session is still aal1. */
function StepUpFlow({ factor }: { factor: Factor }): JSX.Element {
  return (
    <div className="space-y-4">
      <p role="alert" className="text-base text-fg">
        Bu oturum doğrulanmadı. Devam etmek için uygulamadaki kodu gir.
      </p>
      <CodeForm id="mfa-stepup-code" factorId={factor.id} submitLabel="Doğrula" />
    </div>
  )
}

/** (c) The session is aal2: the registered devices, each removable in two steps. */
function FactorList({ factors }: { factors: Factor[] }): JSX.Element {
  const unenrollFactor = useUnenrollFactor()
  const [armedFactorId, setArmedFactorId] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border border-y border-border">
        {factors.map((factor) => {
          const label = factor.friendly_name ?? factor.factor_type
          return (
            <li
              key={factor.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
            >
              <div className="min-w-0">
                <p className="text-base font-bold break-words text-fg">{label}</p>
                <p className="text-sm text-fg-muted">
                  Eklendi: {formatDayMonth(factor.created_at)}
                </p>
              </div>
              {armedFactorId !== factor.id ? (
                <button
                  type="button"
                  onClick={() => setArmedFactorId(factor.id)}
                  aria-label={`${label} faktörünü kaldır`}
                  className={buttonDanger}
                >
                  Kaldır
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-danger">Emin misin?</span>
                  <button
                    type="button"
                    onClick={() => {
                      unenrollFactor.mutate({ factorId: factor.id })
                      setArmedFactorId(null)
                    }}
                    disabled={unenrollFactor.isPending}
                    aria-busy={unenrollFactor.isPending}
                    className={buttonDangerFilled}
                  >
                    Evet, kaldır
                  </button>
                  <button
                    type="button"
                    onClick={() => setArmedFactorId(null)}
                    className={buttonOutline}
                  >
                    Vazgeç
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-base text-fg-muted">
        Son cihazını kaldırırsan iki adımlı doğrulama kapanır. Koçlar yeniden kurana kadar verilere
        erişemez.
      </p>
    </div>
  )
}

function SecurityBody({ status }: { status: MfaStatus }): JSX.Element {
  if (status.isAal2) return <FactorList factors={status.factors} />
  if (status.hasVerifiedFactor && status.needsStepUp && status.verifiedTotpFactor) {
    return <StepUpFlow factor={status.verifiedTotpFactor} />
  }
  return <EnrollFlow />
}

export function SecuritySection(): JSX.Element {
  const statusQuery = useMfaStatus()

  return (
    <AccountSection headingId="security-heading" title="İki adımlı doğrulama">
      <QueryState
        isLoading={statusQuery.isLoading}
        isError={statusQuery.isError}
        error={statusQuery.error}
        onRetry={() => void statusQuery.refetch()}
      >
        <SecurityBody status={statusQuery.data ?? emptyMfaStatus()} />
      </QueryState>
    </AccountSection>
  )
}
