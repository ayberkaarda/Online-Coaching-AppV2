'use client'

// Rule-based diet calculator. It only fills the draft; saving is a separate step.

import { zodResolver } from '@hookform/resolvers/zod'
import type { JSX } from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { useGenerateDiet } from '@repo/api-client'
import { DAY_NAMES, type FoodItem, type NutritionPlan } from '@repo/types'
import { aiDietSchema } from '@repo/types/schemas'

import { buttonPrimary, field, fieldLabel } from '@/components/ui'
import { Notice } from '@/components/ui/Notice'
import { recordActivityEvent } from '@/lib/activity/emit'
import { formatInteger } from '@/lib/format'
import { emptyNutritionPlan, sumPlanCalories } from '@/lib/nutrition-plan'

export interface DietGeneratorFormProps {
  foods: readonly FoodItem[]
  onGenerated: (plan: NutritionPlan) => void
}

export function DietGeneratorForm({ foods, onGenerated }: DietGeneratorFormProps): JSX.Element {
  const generateDiet = useGenerateDiet()
  const isGenerating = generateDiet.isPending
  const [targetCalories, setTargetCalories] = useState(0)
  const [excludedFoods, setExcludedFoods] = useState<readonly string[]>([])
  const [notices, setNotices] = useState<readonly string[]>([])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(aiDietSchema),
    defaultValues: {
      age: 20,
      height_cm: 175,
      weight_kg: 70,
      gender: 'male',
      steps: 6500,
      goal: 'maintain',
      user_prompt: '',
    },
  })

  const onGenerate = handleSubmit(async (values) => {
    // A failed request must not leave the notes of the previous plan on the screen.
    setTargetCalories(0)
    setExcludedFoods([])
    setNotices([])

    // İstek Next.js proxy route'una gider; hata mesajları hook/proxy tarafından verilir.
    const result = await generateDiet.mutateAsync(values)
    // Faz 4.8 §7c — AI üretimi yalnızca BAŞARIDA sayılır (mutateAsync hatada fırlatır).
    recordActivityEvent('ai_generated')

    setTargetCalories(result.target_calories)
    setExcludedFoods(result.excluded_foods ?? [])
    setNotices(result.notices ?? [])

    const next = emptyNutritionPlan()
    for (const day of DAY_NAMES) {
      const items = result.diet_plan[day] ?? ''
      next[day] = { items, total: sumPlanCalories(foods, items) }
    }
    onGenerated(next)
  })

  return (
    <form
      onSubmit={onGenerate}
      noValidate
      className="rounded-panel border border-border bg-surface p-5"
    >
      <h3 className="mb-4 text-base font-bold text-fg">Kaloriyi hesapla, plan oluştur</h3>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="ai-diet-age" className={fieldLabel}>
              Yaş
            </label>
            <input
              id="ai-diet-age"
              type="number"
              {...register('age')}
              aria-invalid={errors.age ? 'true' : 'false'}
              className={field}
            />
            {errors.age ? (
              <p role="alert" className="mt-1 text-sm font-bold text-danger">
                {errors.age.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-diet-height" className={fieldLabel}>
              Boy (cm)
            </label>
            <input
              id="ai-diet-height"
              type="number"
              {...register('height_cm')}
              aria-invalid={errors.height_cm ? 'true' : 'false'}
              className={field}
            />
            {errors.height_cm ? (
              <p role="alert" className="mt-1 text-sm font-bold text-danger">
                {errors.height_cm.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-diet-weight" className={fieldLabel}>
              Kilo (kg)
            </label>
            <input
              id="ai-diet-weight"
              type="number"
              {...register('weight_kg')}
              aria-invalid={errors.weight_kg ? 'true' : 'false'}
              className={field}
            />
            {errors.weight_kg ? (
              <p role="alert" className="mt-1 text-sm font-bold text-danger">
                {errors.weight_kg.message}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="ai-diet-gender" className={fieldLabel}>
              Cinsiyet
            </label>
            <select id="ai-diet-gender" {...register('gender')} className={field}>
              <option value="male">Erkek</option>
              <option value="female">Kadın</option>
            </select>
          </div>
          <div>
            <label htmlFor="ai-diet-steps" className={fieldLabel}>
              Günlük adım sayısı
            </label>
            <select id="ai-diet-steps" {...register('steps')} className={field}>
              <option value={4000}>&lt; 5.000 Adım (Masa Başı)</option>
              <option value={6500}>5.000 - 8.000 Adım</option>
              <option value={9000}>8.000 - 10.000 Adım</option>
              <option value={11000}>10.000 - 12.000 Adım</option>
              <option value={13000}>12.000+ Adım (Çok Hareketli)</option>
            </select>
          </div>
          <div>
            <label htmlFor="ai-diet-goal" className={fieldLabel}>
              Hedef
            </label>
            <select id="ai-diet-goal" {...register('goal')} className={field}>
              <option value="maintain">Koruma (0 kcal)</option>
              <option value="cut">Definasyon (-500 kcal)</option>
              <option value="bulk">Bulk (+500 kcal)</option>
            </select>
            {errors.goal ? (
              <p role="alert" className="mt-1 text-sm font-bold text-danger">
                {errors.goal.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-4">
          <label htmlFor="ai-diet-prompt" className={fieldLabel}>
            Üretmeden önce belirtmek istediklerin
          </label>
          <textarea
            id="ai-diet-prompt"
            {...register('user_prompt')}
            aria-describedby="ai-diet-prompt-hint"
            placeholder="Örn: Yulaf ve tavuk yemem alternatif öner. Yağı zeytinyağı + kuruyemiş olarak ayarla..."
            className={`${field} min-h-[90px]`}
          />
          <p id="ai-diet-prompt-hint" className="text-sm text-fg-muted">
            Besin alerjin varsa yaz, planı kullanmadan önce de kendin kontrol et.
          </p>
          <div className="flex flex-row-reverse flex-wrap items-center justify-end gap-4">
            {targetCalories > 0 && (
              <p role="status" aria-live="polite" className="text-base text-fg">
                Günlük hedef{' '}
                <strong className="font-mono font-bold">
                  {formatInteger(targetCalories)} kcal
                </strong>
              </p>
            )}
            <button
              type="submit"
              disabled={isGenerating}
              aria-busy={isGenerating}
              className={buttonPrimary}
            >
              {isGenerating ? 'Hesaplanıyor' : 'Oluştur'}
            </button>
          </div>
          {notices.length > 0 ? (
            <Notice tone="error">
              {notices.map((notice) => (
                <p key={notice}>{notice}</p>
              ))}
            </Notice>
          ) : null}
          {excludedFoods.length > 0 ? (
            <Notice tone="success">Plana konmayan besinler: {excludedFoods.join(', ')}</Notice>
          ) : null}
        </div>
      </div>
    </form>
  )
}
