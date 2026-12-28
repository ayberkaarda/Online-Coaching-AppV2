'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { JSX } from 'react'
import { useForm } from 'react-hook-form'

import { describeError, useSignIn } from '@repo/api-client'
import { loginSchema, type LoginInput } from '@repo/types/schemas'

import { AuthFrame } from '@/components/auth/AuthFrame'
import { useCaptcha } from '@/components/auth/use-captcha'
import { Notice, TextField } from '@/components/ui'
import { buttonPrimary, buttonQuiet } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

export default function LoginPage(): JSX.Element {
  const router = useRouter()
  const signIn = useSignIn()
  const captcha = useCaptcha()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  const onSubmit = handleSubmit((values) => {
    if (!captcha.ready) return
    signIn.mutate(
      { ...values, captchaToken: captcha.token },
      {
        onSuccess: () => {
          router.push('/')
          router.refresh()
        },
        onError: captcha.renew,
      }
    )
  })

  return (
    <AuthFrame title="Giriş yap">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {signIn.error ? <Notice tone="error">{describeError(signIn.error)}</Notice> : null}
        <TextField
          id="login-email"
          label="E-posta"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          id="login-password"
          label="Şifre"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {captcha.widget}
        <button
          type="submit"
          disabled={signIn.isPending || !captcha.ready}
          aria-busy={signIn.isPending}
          className={cn(buttonPrimary, 'w-full')}
        >
          {signIn.isPending ? 'Giriş yapılıyor' : 'Giriş yap'}
        </button>
      </form>
      <Link href="/forgot-password" className={cn(buttonQuiet, 'mt-3 w-full')}>
        Şifremi unuttum
      </Link>
    </AuthFrame>
  )
}
