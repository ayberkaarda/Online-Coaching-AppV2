'use client'

// Date of birth and height, for every role on their own account. A trigger in the database lets
// nobody write them for someone else, not even the coach. The age is never stored, it is worked
// out from the date of birth. Weight is not here on purpose: `progress_entries` is its only source.

import { zodResolver } from '@hookform/resolvers/zod'
import type { JSX } from 'react'
import { useForm } from 'react-hook-form'

import { describeError, useUpdateBodyMetrics, type ProfileWithAvatar } from '@repo/api-client'

import { AccountSection } from '@/components/account/AccountSection'
import { Notice, TextField } from '@/components/ui'
import { buttonPrimary } from '@/components/ui/controls'
import {
  HEIGHT_CM_MAX,
  HEIGHT_CM_MIN,
  bodyMetricsSchema,
  calculateAge,
  type BodyMetricsInput,
} from '@/lib/body-metrics'

export function BodyMetrics({ profile }: { profile: ProfileWithAvatar }): JSX.Element {
  const updateBodyMetrics = useUpdateBodyMetrics()

  // Fields speak in text (empty is `''`) and the schema answers `null`, so the types differ.
  const defaultValues = {
    birth_date: profile.birth_date ?? '',
    height_cm: profile.height_cm ?? '',
  } as unknown as BodyMetricsInput

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(bodyMetricsSchema), defaultValues })

  const age = calculateAge(profile.birth_date)

  const onSubmit = handleSubmit((values) => {
    updateBodyMetrics.mutate(
      { userId: profile.id, birth_date: values.birth_date, height_cm: values.height_cm },
      { onSuccess: () => reset(values) }
    )
  })

  return (
    <AccountSection
      headingId="body-metrics-heading"
      title="Künye"
      description="Program ve beslenme önerileri bunlarla hesaplanır. Zorunlu değil ve yalnızca sen doldurabilirsin. Kilon ilerleme kayıtlarından okunur."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="birth-date"
            label="Doğum tarihi"
            type="date"
            autoComplete="bday"
            hint={age === null ? undefined : `Kayıtlı doğum tarihine göre yaşın ${age}`}
            error={errors.birth_date?.message}
            {...register('birth_date')}
          />
          <TextField
            id="height-cm"
            label="Boy (cm)"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={HEIGHT_CM_MIN}
            max={HEIGHT_CM_MAX}
            autoComplete="off"
            error={errors.height_cm?.message}
            {...register('height_cm')}
          />
        </div>
        {/* The toast goes away, the reason has to stay next to the form. */}
        {updateBodyMetrics.isError && updateBodyMetrics.error ? (
          <Notice tone="error">
            Künye kaydedilemedi. {describeError(updateBodyMetrics.error)}
          </Notice>
        ) : null}
        <button
          type="submit"
          disabled={updateBodyMetrics.isPending}
          aria-busy={updateBodyMetrics.isPending}
          className={buttonPrimary}
        >
          {updateBodyMetrics.isPending ? 'Kaydediliyor' : 'Künyeyi kaydet'}
        </button>
      </form>
    </AccountSection>
  )
}
