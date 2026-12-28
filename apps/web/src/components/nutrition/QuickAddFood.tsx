'use client'

import type { JSX, KeyboardEvent } from 'react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { DAY_NAMES, type DayName, type FoodItem } from '@repo/types'

import { buttonOutline, field, fieldLabel } from '@/components/ui'
import { DAYS } from '@/lib/utils'

export interface QuickAddFoodProps {
  foods: readonly FoodItem[]
  /** `entry` is one `food:grams` token. */
  onAdd: (day: DayName, entry: string) => void
}

/** Finds a food in the catalogue and appends it to a day. */
export function QuickAddFood({ foods, onAdd }: QuickAddFoodProps): JSX.Element {
  const [quickAddDay, setQuickAddDay] = useState<DayName>(DAY_NAMES[0])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null)
  const [quickAddGrams, setQuickAddGrams] = useState('100')
  const [activeIndex, setActiveIndex] = useState(-1)

  const suggestions = useMemo(() => {
    if (searchQuery.trim().length <= 1 || selectedFood) return []
    const q = searchQuery.toLowerCase()
    return foods.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 5)
  }, [searchQuery, selectedFood, foods])

  const isListOpen = suggestions.length > 0
  const activeOption = activeIndex >= 0 ? suggestions[activeIndex] : undefined

  const pickFood = (food: FoodItem): void => {
    setSelectedFood(food)
    setSearchQuery(food.name)
    setActiveIndex(-1)
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (!isListOpen) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
    } else if (event.key === 'Enter') {
      const candidate = activeIndex >= 0 ? suggestions[activeIndex] : suggestions[0]
      if (candidate) {
        event.preventDefault()
        pickFood(candidate)
      }
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setActiveIndex(-1)
      setSearchQuery('')
    }
  }

  const handleQuickAdd = (): void => {
    if (!selectedFood) {
      toast.error('Lütfen listeden bir besin seçin.')
      return
    }
    const grams = Number.parseInt(quickAddGrams, 10)
    if (!Number.isFinite(grams) || grams <= 0) {
      toast.error('Geçerli bir gramaj girin.')
      return
    }

    onAdd(quickAddDay, `${selectedFood.name}:${grams}`)
    setSearchQuery('')
    setSelectedFood(null)
    setQuickAddGrams('100')
    setActiveIndex(-1)
  }

  return (
    <div className="relative z-10 flex flex-wrap items-end gap-3">
      <div className="min-w-28 flex-1">
        <label htmlFor="quick-add-day" className={fieldLabel}>
          Gün
        </label>
        <select
          id="quick-add-day"
          value={quickAddDay}
          onChange={(e) => setQuickAddDay(e.target.value as DayName)}
          className={field}
        >
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="relative min-w-52 flex-[2]">
        <label htmlFor="quick-add-search" className={fieldLabel}>
          Besin ara
        </label>
        <input
          id="quick-add-search"
          type="text"
          role="combobox"
          aria-expanded={isListOpen}
          aria-controls="quick-add-listbox"
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? `food-option-${activeOption.id}` : undefined}
          placeholder="Örn: Yulaf, Tavuk..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            setSelectedFood(null)
            setActiveIndex(-1)
          }}
          onKeyDown={handleSearchKeyDown}
          className={field}
        />
        {isListOpen && (
          <div
            id="quick-add-listbox"
            role="listbox"
            aria-label="Besin önerileri"
            className="absolute top-full left-0 z-50 mt-1 w-full overflow-hidden rounded-control border border-border bg-surface"
          >
            {suggestions.map((food, index) => (
              <button
                type="button"
                key={food.id}
                id={`food-option-${food.id}`}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => pickFood(food)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`w-full cursor-pointer border-b border-border p-3 text-left text-sm last:border-0 ${
                  index === activeIndex ? 'bg-accent/10' : 'hover:bg-accent/10'
                }`}
              >
                <span className="font-bold text-fg">{food.name}</span>{' '}
                <span className="text-sm text-fg-muted">({food.calories_per_100g} kcal/100g)</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="min-w-28 flex-1">
        <label htmlFor="quick-add-grams" className={fieldLabel}>
          Gram
        </label>
        <input
          id="quick-add-grams"
          type="number"
          value={quickAddGrams}
          onChange={(e) => setQuickAddGrams(e.target.value)}
          className={field}
        />
      </div>

      <button type="button" onClick={handleQuickAdd} className={`${buttonOutline} max-sm:w-full`}>
        Listeye ekle
      </button>
    </div>
  )
}
