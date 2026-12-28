'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import type { JSX } from 'react'
import { useForm } from 'react-hook-form'

import { useUpdatePassword } from '@repo/api-client'
import { passwordChangeSchema, type PasswordChangeInput } from '@repo/types/schemas'

import { AccountSection } from '@/components/account/AccountSection'
import { TextField } from '@/components/ui'
import { buttonPrimary } from '@/components/ui/controls'

export function ChangePassword(): JSX.Element {
  const updatePassword = useUpdatePassword()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordChangeInput>({ resolver: zodResolver(passwordChangeSchema) })

  const onSubmit = handleSubmit((values) => {
    updatePassword.mutate(values.password, { onSuccess: () => reset() })
  })

  return (
    <AccountSection headingId="password-heading" title="Şifre">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          id="new-password"
          label="Yeni şifre"
          type="password"
          autoComplete="new-password"
          className="max-w-sm"
          error={errors.password?.message}
          {...register('password')}
        />
        <button
          type="submit"
          disabled={updatePassword.isPending}
          aria-busy={updatePassword.isPending}
          className={buttonPrimary}
        >
          {updatePassword.isPending ? 'Güncelleniyor' : 'Şifreyi güncelle'}
        </button>
      </form>
    </AccountSection>
  )
}
