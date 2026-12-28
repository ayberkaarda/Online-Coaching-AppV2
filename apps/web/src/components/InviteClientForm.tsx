'use client'

// Danışan daveti — koç arayüzü (Faz 4.9 dilim 2).
//
// Sunucu ucu : `apps/web/src/app/api/coach/invite-client/route.ts` (bu dilimde DEĞİŞMEDİ)
// Hook       : `useInviteClient` (`packages/api-client/src/hooks/useSession.ts`)
// Karar kaydı: `docs/adr/0027-danisan-daveti.md`
//
// ─────────────────────────────────────────────────────────────────────────────
// HATA METİNLERİ SUNUCUDAN GELİR, BURADA TEKRAR YAZILMAZ
// ─────────────────────────────────────────────────────────────────────────────
// `ApiError.message`, route'un ürettiği Türkçe metnin AYNISIdır (409 için
// `EMAIL_TAKEN_MESSAGE`, 403 için `MFA_REQUIRED_MESSAGE`, 429 için hız sınırı metni,
// 503 için yapılandırma metni — bkz. route.ts). Burada ikinci bir kopya tutmak drift
// riski taşırdı (biri değişip diğeri unutulur, bkz. ADR-0027 Karar 2'nin "asıl garanti"
// tartışmasındaki AYNI disiplin). TEK istisna `MFA_REQUIRED`: sunucu mesajı yeterli ama
// arayüz AYRICA Güvenlik bölümüne bir bağlantı ekler (`/profile#guvenlik`, `CoachMfaGate`
// ile AYNI hedef) — bunu sunucu döndüremez, yalnızca kod (`MFA_REQUIRED`) üzerinden
// istemcide eklenir.
//
// BAĞLANTI/TOKEN HİÇ GÖSTERİLMEZ: sunucu yanıtı zaten `{ ok: true }`'dan başka bir şey
// TAŞIMAZ (ADR-0027 Karar 1) — başarı durumunda yalnızca "e-posta gönderildi" denir.

import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { useInviteClient } from '@repo/api-client'
import { ApiError } from '@repo/api-client/api/client'

import { buttonPrimary, field, fieldLabel } from '@/components/ui'

const inviteClientFormSchema = z.object({
  email: z
    .string({ error: 'E-posta adresi zorunludur.' })
    .trim()
    .min(1, { message: 'E-posta adresi zorunludur.' })
    .email({ message: 'Geçerli bir e-posta adresi girin.' }),
  full_name: z
    .string()
    .trim()
    .max(120, { message: 'Ad soyad en fazla 120 karakter olabilir.' })
    .optional(),
})

type InviteClientFormValues = z.infer<typeof inviteClientFormSchema>

const GENERIC_ERROR_MESSAGE = 'Davet gönderilemedi. Lütfen tekrar deneyin.'

export interface InviteClientFormProps {
  /** Back to the list on phones, where the form has the screen to itself. */
  onBack?: () => void
}

export function InviteClientForm({ onBack }: InviteClientFormProps): JSX.Element {
  const inviteClient = useInviteClient()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteClientFormValues>({ resolver: zodResolver(inviteClientFormSchema) })

  const error = inviteClient.error
  const isApiError = ApiError.isApiError(error)
  // MFA_REQUIRED'da mesaj yeterli değildir: koç NEREYE gideceğini bilmeli — bkz. dosya başlığı.
  const isMfaRequired = isApiError && (error as ApiError).code === 'MFA_REQUIRED'

  const onSubmit = handleSubmit((values) => {
    inviteClient.mutate(
      { email: values.email, full_name: values.full_name ? values.full_name : undefined },
      { onSuccess: () => reset() }
    )
  })

  return (
    <section
      aria-labelledby="invite-client-heading"
      className="max-w-xl space-y-5 px-5 pt-5 pb-12 md:px-8"
    >
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex min-h-11 items-center gap-2 text-base font-bold text-accent md:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          Kullanıcılar
        </button>
      ) : null}
      <div className="space-y-2">
        <h2 id="invite-client-heading" className="text-25 font-extrabold text-fg">
          Danışan davet et
        </h2>
        <p className="text-base text-fg-muted">
          Yazdığın adrese bir davet bağlantısı gider; danışan şifresini kendisi belirler.
        </p>
      </div>

      {inviteClient.isSuccess && (
        <div
          role="status"
          className="rounded-control border border-success/30 bg-success/10 p-4 text-base font-bold text-success"
        >
          Davet e-postası gönderildi.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="space-y-2 rounded-control border border-danger/30 bg-danger/10 p-4 text-base font-bold text-danger"
        >
          <p>{isApiError ? (error as ApiError).message : GENERIC_ERROR_MESSAGE}</p>
          {isMfaRequired && (
            <Link href="/profile#guvenlik" className="inline-block underline">
              Güvenlik bölümüne git
            </Link>
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <div>
          <label htmlFor="invite-client-email" className={fieldLabel}>
            E-posta
          </label>
          <input
            id="invite-client-email"
            type="email"
            autoComplete="email"
            aria-invalid={errors.email ? 'true' : 'false'}
            aria-describedby={errors.email ? 'invite-client-email-error' : undefined}
            className={field}
            placeholder="danisan@ornek.com"
            {...register('email')}
          />
          {errors.email && (
            <p
              id="invite-client-email-error"
              role="alert"
              className="mt-1 text-sm font-bold text-danger"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="invite-client-full-name" className={fieldLabel}>
            Ad soyad (isteğe bağlı)
          </label>
          <input
            id="invite-client-full-name"
            type="text"
            autoComplete="name"
            className={field}
            placeholder="Ayşe Yılmaz"
            {...register('full_name')}
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={inviteClient.isPending}
            aria-busy={inviteClient.isPending}
            className={`${buttonPrimary} max-sm:w-full`}
          >
            {inviteClient.isPending ? 'Gönderiliyor...' : 'Davet gönder'}
          </button>
        </div>
      </form>
    </section>
  )
}
