'use client'

// Water, sodium and macros of the day. The day has one report: sending it again changes it,
// so a report that is already there is filled in first.

import { zodResolver } from '@hookform/resolvers/zod'
import type { JSX } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { useCreateDailyLog, useDailyLogs } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { dailyLogSchema } from '@repo/types/schemas'

import { TextField, buttonPrimary } from '@/components/ui'
import { recordActivityEvent } from '@/lib/activity/emit'

const FIELDS = [
  { name: 'water_lt', label: 'Su (litre)', inputMode: 'decimal' },
  { name: 'sodium_mg', label: 'Sodyum (mg)', inputMode: 'numeric' },
  { name: 'protein', label: 'Protein (g)', inputMode: 'numeric' },
  { name: 'carb', label: 'Karbonhidrat (g)', inputMode: 'numeric' },
  { name: 'fat', label: 'Yağ (g)', inputMode: 'numeric' },
] as const

/** The schema reads numbers with a point; Turkish keyboards write a comma. */
const withPoint = (value: unknown): unknown =>
  typeof value === 'string' ? value.trim().replace(',', '.') : value

/** The report shows "2.000 mg", so that spelling has to come back as two thousand. */
const wholeNumber = (value: unknown): unknown =>
  typeof value === 'string' && /^\s*\d{1,3}(\.\d{3})+\s*$/.test(value)
    ? value.trim().replaceAll('.', '')
    : withPoint(value)

export function DailyReportForm({ clientId }: { clientId: string }): JSX.Element {
  const createDailyLog = useCreateDailyLog()
  const { data: reports, refetch } = useDailyLogs(clientId)
  const [isChecking, setIsChecking] = useState(false)
  const today = todayIsoDate()
  const sent = reports?.find((report) => report.log_date === today)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(dailyLogSchema),
    values: sent
      ? {
          water_lt: sent.water_lt ?? 0,
          sodium_mg: sent.sodium_mg ?? 0,
          protein: sent.macros.protein,
          carb: sent.macros.carb,
          fat: sent.macros.fat,
        }
      : undefined,
    // A refetch must not replace what is being typed.
    resetOptions: { keepDirtyValues: true },
  })

  const onSubmit = handleSubmit(async (values) => {
    // Every field is written, and an empty one as 0. So today's report has to be on screen as
    // it is now, also when it was sent from another device.
    setIsChecking(true)
    const latest = await refetch().finally(() => setIsChecking(false))
    if (latest.isError || !latest.data) {
      toast.error('Rapor gönderilmedi: bugünün kaydı okunamadı. Birazdan yeniden dene.')
      return
    }
    const now = latest.data.find((report) => report.log_date === today)
    if (JSON.stringify(now) !== JSON.stringify(sent)) {
      toast.info('Bugünün raporu bu arada değişti. Alanlara bak ve yeniden gönder.')
      return
    }
    createDailyLog.mutate(
      {
        clientId,
        water_lt: values.water_lt,
        sodium_mg: values.sodium_mg,
        macros: { protein: values.protein, carb: values.carb, fat: values.fat },
        // The user's own calendar day, sent on purpose: the database default is the UTC day,
        // and a report sent after midnight would overwrite yesterday's (`@repo/api-client/date`).
        log_date: today,
      },
      { onSuccess: () => recordActivityEvent('daily_log_submitted') }
    )
  })

  const isBusy = isChecking || createDailyLog.isPending

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="daily-form-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="daily-form-title" className="text-20 font-bold text-fg">
          Bugün
        </h2>
        <p className="text-base text-fg-muted">
          {sent
            ? 'Bugünün raporu gönderildi. Değiştirip yeniden gönderebilirsin.'
            : 'Boş bıraktığın alan 0 sayılır.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ name, label, inputMode }) => (
          <TextField
            key={name}
            id={`daily-${name}`}
            label={label}
            inputMode={inputMode}
            autoComplete="off"
            error={errors[name]?.message}
            {...register(name, {
              setValueAs: name === 'sodium_mg' ? wholeNumber : withPoint,
            })}
          />
        ))}
      </div>
      <button
        type="submit"
        disabled={isBusy}
        aria-busy={isBusy}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        {sent ? 'Raporu güncelle' : 'Raporu gönder'}
      </button>
    </form>
  )
}
