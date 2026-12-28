'use client'

// The client adds and deletes their own meals. The coach never sees these controls.

import { Plus } from 'lucide-react'
import type { JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useCreateNutritionLog, useDeleteNutritionLog, type NutritionLog } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import type { FoodItem } from '@repo/types'

import { MealLogList } from './MealLogList'

/** Ondalık olmayan pozitif sayı ayrıştırır; boş string `null`, geçersiz değer `undefined` döner. */
function parseOptionalNonNegativeInt(raw: string): number | null | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed) || parsed < 0) return undefined
  return parsed
}

export interface ClientMealSectionProps {
  clientId: string
  logs: NutritionLog[]
  foodDB: readonly FoodItem[]
}

export function ClientMealSection({ clientId, logs, foodDB }: ClientMealSectionProps): JSX.Element {
  const createLog = useCreateNutritionLog()
  const deleteLog = useDeleteNutritionLog()

  const [description, setDescription] = useState('')
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const [carb, setCarb] = useState('')
  const [fat, setFat] = useState('')
  const [assistFood, setAssistFood] = useState('')
  const [assistGrams, setAssistGrams] = useState('100')

  const handleCalculateFromFood = (): void => {
    const grams = Number.parseInt(assistGrams, 10)
    const food = foodDB.find((f) => f.name.toLowerCase() === assistFood.toLowerCase().trim())
    if (!food) {
      toast.error('Katalogda bu isimde bir besin bulunamadı.')
      return
    }
    if (!Number.isFinite(grams) || grams <= 0) {
      toast.error('Geçerli bir gramaj girin.')
      return
    }
    const computedKcal = Math.round((food.calories_per_100g * grams) / 100)
    setKcal(String(computedKcal))
    setDescription((prev) => (prev.trim() === '' ? `${food.name} ${grams}g` : prev))
  }

  const handleSubmit = (): void => {
    if (description.trim() === '') {
      toast.error('Öğün açıklaması girin.')
      return
    }
    const parsedKcal = parseOptionalNonNegativeInt(kcal)
    const parsedProtein = parseOptionalNonNegativeInt(protein)
    const parsedCarb = parseOptionalNonNegativeInt(carb)
    const parsedFat = parseOptionalNonNegativeInt(fat)
    if (
      parsedKcal === undefined ||
      parsedProtein === undefined ||
      parsedCarb === undefined ||
      parsedFat === undefined
    ) {
      toast.error('Makro alanları negatif olmayan tam sayı olmalı (boş bırakılabilir).')
      return
    }

    createLog.mutate(
      {
        clientId,
        description: description.trim(),
        kcal: parsedKcal,
        protein_g: parsedProtein,
        carb_g: parsedCarb,
        fat_g: parsedFat,
        // Kullanıcının YEREL günü, AÇIKÇA gönderilir: dashboard (`todayTotals`)
        // aynı `todayIsoDate()` değeriyle filtreler. Alan boş bırakılıp DB'nin
        // UTC `current_date` varsayılanına düşülseydi, UTC+3'te gece
        // 00:00–03:00 arasında eklenen öğün "dün"e yazılır ve toplamda hiç
        // görünmezdi (bkz. `@repo/api-client/date`).
        log_date: todayIsoDate(),
      },
      {
        onSuccess: () => {
          setDescription('')
          setKcal('')
          setProtein('')
          setCarb('')
          setFat('')
          setAssistFood('')
          setAssistGrams('100')
        },
      }
    )
  }

  return (
    <div className="space-y-4 rounded-panel border border-border bg-surface p-5">
      <h4 className="flex items-center gap-2 text-sm font-bold text-fg">
        <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
        Öğün Ekle
      </h4>

      <div className="grid gap-3 md:grid-cols-[2fr,1fr,auto]">
        <div>
          <label
            htmlFor="nutrition-log-food"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            BESİNDEN HESAPLA (opsiyonel)
          </label>
          <input
            id="nutrition-log-food"
            list="nutrition-log-food-options"
            value={assistFood}
            onChange={(e) => setAssistFood(e.target.value)}
            placeholder="Katalogdan besin ara..."
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
          <datalist id="nutrition-log-food-options">
            {foodDB.map((food) => (
              <option key={food.id} value={food.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label
            htmlFor="nutrition-log-grams"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            GRAMAJ
          </label>
          <input
            id="nutrition-log-grams"
            type="number"
            min={0}
            value={assistGrams}
            onChange={(e) => setAssistGrams(e.target.value)}
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
        </div>
        <button
          type="button"
          onClick={handleCalculateFromFood}
          className="self-end rounded-control border border-accent/30 px-4 py-2.5 text-xs font-bold text-accent transition-colors hover:bg-accent/10"
        >
          Kaloriyi Hesapla
        </button>
      </div>

      <div>
        <label
          htmlFor="nutrition-log-description"
          className="mb-1 block text-[10px] font-bold text-fg-muted"
        >
          AÇIKLAMA
        </label>
        <input
          id="nutrition-log-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Örn: Izgara tavuk + pilav"
          className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label
            htmlFor="nutrition-log-kcal"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            KALORİ
          </label>
          <input
            id="nutrition-log-kcal"
            type="number"
            min={0}
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
        </div>
        <div>
          <label
            htmlFor="nutrition-log-protein"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            PROTEİN (g)
          </label>
          <input
            id="nutrition-log-protein"
            type="number"
            min={0}
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
        </div>
        <div>
          <label
            htmlFor="nutrition-log-carb"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            KARB (g)
          </label>
          <input
            id="nutrition-log-carb"
            type="number"
            min={0}
            value={carb}
            onChange={(e) => setCarb(e.target.value)}
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
        </div>
        <div>
          <label
            htmlFor="nutrition-log-fat"
            className="mb-1 block text-[10px] font-bold text-fg-muted"
          >
            YAĞ (g)
          </label>
          <input
            id="nutrition-log-fat"
            type="number"
            min={0}
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            className="w-full rounded-control border border-border-control bg-canvas p-2.5 text-sm text-fg outline-hidden focus:border-accent"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={createLog.isPending}
        aria-busy={createLog.isPending}
        className="w-full rounded-control bg-brand py-2.5 text-sm font-bold text-brand-fg transition-transform active:scale-[0.97] disabled:opacity-50"
      >
        Öğünü Ekle
      </button>

      <MealLogList
        logs={logs}
        allowDelete
        isDeleting={deleteLog.isPending}
        onDelete={(log) => deleteLog.mutate({ id: log.id, clientId })}
      />
    </div>
  )
}
