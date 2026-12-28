'use client'

// Şifremi unuttum sayfası (Faz 4.7 dilim 3).
//
// GÜVENLİK — KULLANICI SAYIMI YOK: bu sayfa gönderim SONRASINDA her zaman AYNI nötr mesajı
// gösterir ("Bu adres kayıtlıysa..."). Supabase'in `resetPasswordForEmail`'i zaten hesap
// var/yok bilgisini sızdırmaz (bkz. `useRequestPasswordReset` doc-comment'i,
// `packages/api-client/src/hooks/useSession.ts`), ama asıl disiplin BURADADIR: mutasyon
// başarılı da olsa (ağ hatası, zaman aşımı vb.) BAŞARISIZ da olsa arayüz AYNI ekranı
// gösterir. `onSettled` bilerek `onSuccess` yerine kullanılıyor — aksi halde bir hata
// durumunda kullanıcı "e-posta gönderilemedi" gibi ayırt edici bir sinyal görürdü.
//
// The one exception is a rejected captcha. The auth server checks it before it looks at the
// address, so the error says nothing about the account, and "we sent an email" would be false.

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import type { JSX } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { describeError, isCaptchaError, useRequestPasswordReset } from '@repo/api-client'

import { AuthFrame } from '@/components/auth/AuthFrame'
import { useCaptcha } from '@/components/auth/use-captcha'
import { Notice, TextField } from '@/components/ui'
import { buttonPrimary, buttonQuiet } from '@/components/ui/controls'
import { clientEnv } from '@/env'
import { cn } from '@/lib/utils'

// `packages/types/src/schemas.ts` BİLEREK DEĞİŞTİRİLMEDİ (bu dilimin dosya kapsamı dışında);
// e-posta biçimi doğrulaması burada yerel olarak, `loginSchema`'daki alanla AYNI kurallarla
// tanımlanır.
const forgotPasswordSchema = z.object({
  email: z
    .string({ error: 'E-posta zorunludur.' })
    .trim()
    .min(1, { message: 'E-posta zorunludur.' })
    .email({ message: 'Geçerli bir e-posta adresi girin.' }),
})
type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>

const NEUTRAL_MESSAGE =
  'Bu adres kayıtlıysa şifre sıfırlama bağlantısı içeren bir e-posta gönderdik. ' +
  'Gelen kutunu ve spam klasörünü kontrol et.'

export default function ForgotPasswordPage(): JSX.Element {
  const [submitted, setSubmitted] = useState(false)
  const requestReset = useRequestPasswordReset()
  const captcha = useCaptcha()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) })

  const isPending = requestReset.isPending

  const onSubmit = handleSubmit((values) => {
    if (!captcha.ready) return
    requestReset.mutate(
      {
        email: values.email,
        redirectTo: `${clientEnv.NEXT_PUBLIC_APP_URL}/reset-password`,
        captchaToken: captcha.token,
      },
      {
        // Başarı/başarısızlık FARK ETMEZ — hesap sayımı sızdırmamak için her zaman aynı
        // nötr ekran gösterilir (bkz. dosya başı notu).
        onSettled: (_data, error) => {
          if (isCaptchaError(error)) captcha.renew()
          else setSubmitted(true)
        },
      }
    )
  })

  if (submitted) {
    return (
      <AuthFrame title="E-postana bak">
        <Notice tone="success">{NEUTRAL_MESSAGE}</Notice>
        <Link href="/login" className={cn(buttonPrimary, 'mt-5 w-full')}>
          Girişe dön
        </Link>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      title="Şifreni sıfırla"
      intro="Hesabında kayıtlı e-posta adresini yaz, sana bir sıfırlama bağlantısı gönderelim."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {isCaptchaError(requestReset.error) ? (
          <Notice tone="error">{describeError(requestReset.error)}</Notice>
        ) : null}
        <TextField
          id="forgot-password-email"
          label="E-posta"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        {captcha.widget}
        <button
          type="submit"
          disabled={isPending || !captcha.ready}
          aria-busy={isPending}
          className={cn(buttonPrimary, 'w-full')}
        >
          {isPending ? 'Gönderiliyor' : 'Bağlantı gönder'}
        </button>
      </form>
      <Link href="/login" className={cn(buttonQuiet, 'mt-3 w-full')}>
        Girişe dön
      </Link>
    </AuthFrame>
  )
}
