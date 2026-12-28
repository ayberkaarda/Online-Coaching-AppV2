import { Target } from 'lucide-react'
import type { JSX } from 'react'

import type { NutritionTargets, NutritionTotals } from '@repo/api-client'

// ADR-0017: makro bir DÖNGÜ değil bir BÜTÇEDİR, bu yüzden imza öğe halkası
// buraya GİRMEZ (tek anlam kuralı — halka yalnızca döngü/çevrim durumu
// kodlar). Bu yüzden aşağıdaki `MacroDashboard` bileşeni YATAY BAR kullanır;
// hiçbir `<svg>`/`stroke-dashoffset` içermez (regresyon: aynı test dosyası).
//
// AŞIM KARARI: bar dolgusu her zaman [0, 100] aralığına KIRPILIR (bir bar
// konteynerin dışına taşamaz) ama gerçek sayılar ASLA gizlenmez — metin her
// zaman "gerçekleşen / hedef" birimini gösterir ve hedef aşıldığında
// `danger` token'ıyla + "+X aşım" ek metniyle FARK edilir kılınır. Yüzde
// %90'a ulaştığında (henüz aşılmadan) `warning` tonuna geçilir — kullanıcı
// bütçeyi aşmadan ÖNCE uyarılır. Bu, bir halkanın "dolup taşması" gibi
// belirsiz bir görsel duruma girmeden aşımı KESİN biçimde iletir.
export type MacroBudgetState = 'no-target' | 'under' | 'near' | 'over'

export interface MacroBudget {
  state: MacroBudgetState
  /** Bar dolgu genişliği — HER ZAMAN 0-100 aralığına kırpılır. */
  fillPercent: number
  /** Hedefi aşan miktar (yalnızca `state === 'over'` iken > 0 anlamlıdır). */
  overBy: number
}

/** %90 ve üzeri "yaklaşıldı" (near) sayılır — aşım ÖNCESİ uyarı eşiği. */
const NEAR_THRESHOLD = 0.9

/**
 * Hedef vs gerçekleşen tek bir makronun bütçe durumunu hesaplar.
 *
 * `target === null` -> "koç henüz hedef vermedi" (0 İLE KARIŞTIRILMAZ, bkz.
 * 20260817190100 migration yorumu). Bu durumda bar dolgusu 0'dır ama bunun
 * anlamı `MacroDashboard`'da "hedef yok" metniyle ayrıca belirtilir — salt
 * `fillPercent: 0` görüp "hedef 0 kcal, hiç aşılmadı" sonucuna VARILMAZ.
 *
 * `target === 0`: gerçek bir bütçedir (0 bir hedeftir, yokluk değildir). 0'a
 * karşı herhangi bir pozitif tüketim doğrudan AŞIMDIR (bölme sıfıra
 * bölünmeden ayrıca ele alınır).
 */
export function computeMacroBudget(target: number | null, actual: number): MacroBudget {
  if (target === null) return { state: 'no-target', fillPercent: 0, overBy: 0 }

  if (target === 0) {
    return actual > 0
      ? { state: 'over', fillPercent: 100, overBy: actual }
      : { state: 'under', fillPercent: 0, overBy: 0 }
  }

  const ratio = actual / target
  if (ratio > 1) return { state: 'over', fillPercent: 100, overBy: actual - target }

  const fillPercent = Math.max(ratio, 0) * 100
  const state: MacroBudgetState = ratio >= NEAR_THRESHOLD ? 'near' : 'under'
  return { state, fillPercent, overBy: 0 }
}

const MACRO_ROWS: ReadonlyArray<{
  key: keyof NutritionTargets
  label: string
  unit: string
}> = [
  { key: 'kcal', label: 'Kalori', unit: 'kcal' },
  { key: 'protein_g', label: 'Protein', unit: 'g' },
  { key: 'carb_g', label: 'Karbonhidrat', unit: 'g' },
  { key: 'fat_g', label: 'Yağ', unit: 'g' },
]

const BAR_COLOR_BY_STATE: Record<MacroBudgetState, string> = {
  'no-target': 'bg-border',
  under: 'bg-accent',
  near: 'bg-warning',
  over: 'bg-danger',
}

function MacroBudgetRow({
  label,
  unit,
  target,
  actual,
}: {
  label: string
  unit: string
  target: number | null
  actual: number
}): JSX.Element {
  const budget = computeMacroBudget(target, actual)
  const roundedActual = Math.round(actual)

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm">
        <span className="font-bold text-fg-muted">{label}</span>
        <span className={`font-bold ${budget.state === 'over' ? 'text-danger' : 'text-fg'}`}>
          {target === null ? (
            <>
              {roundedActual} {unit}{' '}
              <span className="font-normal text-fg-muted">(hedef belirlenmedi)</span>
            </>
          ) : (
            <>
              {roundedActual} / {target} {unit}
              {budget.state === 'over' && (
                <span className="ml-1 font-normal text-danger">
                  (+{Math.round(budget.overBy)} {unit} aşım)
                </span>
              )}
            </>
          )}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} bütçesi`}
        aria-valuemin={0}
        aria-valuemax={target ?? undefined}
        aria-valuenow={target !== null ? Math.min(roundedActual, target) : undefined}
        aria-valuetext={target === null ? 'Hedef belirlenmedi' : undefined}
        className="h-2.5 w-full overflow-hidden rounded-control bg-surface-sunken"
      >
        <div
          className={`h-full rounded-control transition-all ${BAR_COLOR_BY_STATE[budget.state]}`}
          style={{ width: `${budget.fillPercent}%` }}
        />
      </div>
    </div>
  )
}

export interface MacroDashboardProps {
  targets: NutritionTargets
  totals: NutritionTotals
  /** Coach pages set sections apart with space and a heading, not with a frame. */
  plain?: boolean
}

/** Hedef vs gerçekleşen — YATAY BAR (ADR-0017: halka değil, makro bir bütçedir). */
export function MacroDashboard({
  targets,
  totals,
  plain = false,
}: MacroDashboardProps): JSX.Element {
  const rows = MACRO_ROWS.map((row) => (
    <MacroBudgetRow
      key={row.key}
      label={row.label}
      unit={row.unit}
      target={targets[row.key]}
      actual={totals[row.key]}
    />
  ))

  if (plain) {
    return (
      <section aria-labelledby="macros-today" className="space-y-3">
        <h2 id="macros-today" className="text-20 font-bold text-fg">
          Bugün yediği
        </h2>
        {rows}
      </section>
    )
  }

  return (
    <div className="space-y-4 rounded-panel border border-border bg-surface p-5">
      <h4 className="flex items-center gap-2 text-sm font-bold text-fg">
        <Target aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
        Günlük Makro Durumu
      </h4>
      <div className="space-y-3">{rows}</div>
    </div>
  )
}
