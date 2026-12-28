'use client'

// Rule-based program generator. It only fills a draft; saving or sending it for approval is a
// separate step of the screen around it.

import { zodResolver } from '@hookform/resolvers/zod'
import { Bot, Sparkles } from 'lucide-react'
import type { JSX } from 'react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'

import { useGenerateWorkout, useProfile, useProgressEntries } from '@repo/api-client'
import { DAY_NAMES, type WorkoutPlan } from '@repo/types'
import { aiWorkoutSchema } from '@repo/types/schemas'

import { recordActivityEvent } from '@/lib/activity/emit'
import { calculateAge } from '@/lib/body-metrics'
import { emptyWorkoutPlan } from '@/lib/workout-plan'

export interface ProgramGeneratorFormProps {
  clientId: string | undefined
  onGenerated: (plan: WorkoutPlan) => void
}

export function ProgramGeneratorForm({
  clientId,
  onGenerated,
}: ProgramGeneratorFormProps): JSX.Element {
  const generateWorkout = useGenerateWorkout()

  // --- Otomatik program üretici (kural tabanlı backend) ------------------------
  // B-056: yaş/hedef/kilo ARTIK SABİT DEĞİL — beslenme sekmesindeki
  // (`NutritionTab.tsx` "AI diyetisyen" bölümü) `useForm` + `zodResolver` +
  // `@repo/types/schemas` deseni birebir kopyalanır.
  //
  // #########################################################################
  // # HANGİ ALAN ÖN DOLDURULUR, HANGİSİ HER SEFERİNDE SORULUR                #
  // #########################################################################
  // Künye dilimi (`profiles.birth_date`) ve ilerleme kayıtları (`progress_
  // entries.weight_kg`) artık gerçek veri taşıyor, dolayısıyla:
  //   * `age`    -> `birth_date`ten HESAPLANIR ve ön doldurulur
  //   * `weight` -> EN SON `progress_entries` kaydından ön doldurulur
  // İkisi de yalnızca VARSAYILANDIR: kullanıcı alanı serbestçe değiştirebilir
  // (ör. "6 hafta sonra 80 kg olacağım" senaryosu) ve veri yoksa alan BOŞ
  // kalır — sahte bir varsayılan (20 yaş / 75 kg) KONMAZ, form eskisi gibi
  // çalışır.
  //
  // `goal` (bulk/cut/maintain) BİLEREK ön doldurulmaz ve profile de YAZILMAZ:
  // o bir PLAN-ANLIK tercihtir, kimlik verisi değil. Aynı danışan aynı hafta
  // içinde farklı hedeflerle iki program üretebilir; profile yazılsaydı
  // "danışanın hedefi" diye kalıcılaşır ve bayatlardı.
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(aiWorkoutSchema),
    defaultValues: { user_prompt: '' },
  })

  // Kilo alanı için makul varsayılan: danışanın (`clientId`) EN SON progress_entries
  // kaydı. Kayıt yoksa alan BOŞ bırakılır — sahte bir varsayılan (ör. 75kg) KONMAZ.
  const progressQuery = useProgressEntries(clientId, 90)
  const latestWeightKg = useMemo(() => {
    const entries = progressQuery.data ?? []
    for (let i = entries.length - 1; i >= 0; i--) {
      const weight = entries[i]?.weight_kg
      if (weight !== null && weight !== undefined) return weight
    }
    return null
  }, [progressQuery.data])

  // Aynı "render sırasında setState" kalıbı (bkz. `usePlanDraft`):
  // `clientId` değiştiğinde veya kayıt sorgusu tamamlandığında EN FAZLA BİR KEZ
  // kilo alanı doldurulur; kullanıcının kendi girdiği değer daha sonra EZİLMEZ.
  const weightDefaultKey = clientId ? `${clientId}:${progressQuery.isFetched ? '1' : '0'}` : 'none'
  const [loadedWeightDefaultKey, setLoadedWeightDefaultKey] = useState(weightDefaultKey)
  if (weightDefaultKey !== loadedWeightDefaultKey) {
    setLoadedWeightDefaultKey(weightDefaultKey)
    if (latestWeightKg !== null) setValue('weight', latestWeightKg)
  }

  // Yaş alanı için varsayılan: künyedeki doğum tarihinden HESAPLANIR. Yaş
  // hiçbir yerde SAKLANMAZ (bkz. `@/lib/body-metrics` başlık yorumu) — burada
  // da anlık türetilir, dolayısıyla asla bayatlamaz. Künye boşsa alan BOŞ
  // kalır ve kullanıcı eskisi gibi kendisi yazar.
  const profileQuery = useProfile(clientId)
  const prefilledAge = useMemo(
    () => calculateAge(profileQuery.data?.birth_date),
    [profileQuery.data?.birth_date]
  )

  const ageDefaultKey = clientId ? `${clientId}:${profileQuery.isFetched ? '1' : '0'}` : 'none'
  const [loadedAgeDefaultKey, setLoadedAgeDefaultKey] = useState(ageDefaultKey)
  if (ageDefaultKey !== loadedAgeDefaultKey) {
    setLoadedAgeDefaultKey(ageDefaultKey)
    if (prefilledAge !== null) setValue('age', prefilledAge)
  }

  const onGenerateSmartWorkout = handleSubmit(async (values) => {
    const result = await generateWorkout.mutateAsync(values)
    // Faz 4.8 §7c — AI üretimi yalnızca BAŞARIDA sayılır (mutateAsync hatada fırlatır).
    recordActivityEvent('ai_generated')

    const next = emptyWorkoutPlan()
    for (const day of DAY_NAMES) {
      next[day] = result.workout_plan[day] ?? ''
    }
    onGenerated(next)
  })

  return (
    <form
      onSubmit={onGenerateSmartWorkout}
      noValidate
      className="mb-6 flex flex-col items-start gap-4 rounded-panel border border-border bg-surface p-5 md:flex-row"
    >
      <Bot aria-hidden="true" className="mt-2 h-10 w-10 shrink-0 text-accent" />
      <div className="w-full flex-1 space-y-3">
        <p className="mb-1 block text-xs font-bold tracking-[0.06em] text-accent uppercase">
          OTOMATİK PROGRAM ÜRETİCİ
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="ai-workout-split" className="sr-only">
              Antrenman şablonu
            </label>
            <select
              id="ai-workout-split"
              {...register('split_type')}
              defaultValue=""
              aria-invalid={errors.split_type ? 'true' : 'false'}
              className="w-full rounded-control border border-border-control bg-canvas p-3 text-sm font-semibold text-fg outline-hidden focus:border-accent"
            >
              <option value="">Şablon Seçin...</option>
              <option value="ppl_torso_limbs">PPL + Torso + Limbs (5 Günlük)</option>
              <option value="ppl">Push / Pull / Legs (3 Günlük)</option>
              <option value="upper_lower">Upper / Lower (4 Günlük)</option>
            </select>
            {errors.split_type ? (
              <p role="alert" className="mt-1 text-[10px] font-bold text-danger">
                {errors.split_type.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-workout-age" className="sr-only">
              Yaş
            </label>
            <input
              id="ai-workout-age"
              type="number"
              placeholder="Yaş"
              {...register('age')}
              aria-invalid={errors.age ? 'true' : 'false'}
              className="w-full rounded-control border border-border-control bg-canvas p-3 text-sm text-fg outline-hidden focus:border-accent"
            />
            {errors.age ? (
              <p role="alert" className="mt-1 text-[10px] font-bold text-danger">
                {errors.age.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-workout-weight" className="sr-only">
              Kilo (kg)
            </label>
            <input
              id="ai-workout-weight"
              type="number"
              placeholder="Kilo (kg)"
              {...register('weight')}
              aria-invalid={errors.weight ? 'true' : 'false'}
              className="w-full rounded-control border border-border-control bg-canvas p-3 text-sm text-fg outline-hidden focus:border-accent"
            />
            {errors.weight ? (
              <p role="alert" className="mt-1 text-[10px] font-bold text-danger">
                {errors.weight.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-workout-goal" className="sr-only">
              Hedef
            </label>
            <select
              id="ai-workout-goal"
              {...register('goal')}
              defaultValue=""
              aria-invalid={errors.goal ? 'true' : 'false'}
              className="w-full rounded-control border border-warning/40 bg-warning/10 p-3 text-xs font-bold text-warning outline-hidden focus:border-warning"
            >
              <option value="">Hedef Seçin...</option>
              <option value="maintain">Koruma</option>
              <option value="cut">Definasyon (Yağ Yakımı)</option>
              <option value="bulk">Bulk (Kas Kütlesi)</option>
            </select>
            {errors.goal ? (
              <p role="alert" className="mt-1 text-[10px] font-bold text-danger">
                {errors.goal.message}
              </p>
            ) : null}
          </div>
        </div>
        <div>
          <label
            htmlFor="ai-workout-prompt"
            className="mb-1 block text-xs font-semibold text-fg-muted"
          >
            ÜRETİCİYE TALİMAT VER (PROMPT)
          </label>
          <textarea
            id="ai-workout-prompt"
            {...register('user_prompt')}
            placeholder="Örn: Çarşamba dinlenme. Sadece dumbell kullanacağım..."
            className="min-h-[60px] w-full rounded-control border border-border-control bg-canvas p-3 text-xs text-fg outline-hidden focus:border-accent"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={generateWorkout.isPending}
        aria-busy={generateWorkout.isPending}
        className="flex h-full w-full items-center justify-center gap-1.5 rounded-control bg-brand px-8 py-4 text-sm font-bold text-brand-fg disabled:opacity-50 md:w-auto"
      >
        {generateWorkout.isPending ? (
          'Analiz Ediliyor...'
        ) : (
          <>
            Oluştur
            <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
          </>
        )}
      </button>
    </form>
  )
}
