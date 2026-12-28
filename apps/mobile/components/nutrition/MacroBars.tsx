// Today's totals against the coach's targets. "No target" is said in words and never drawn as
// an empty or full bar.

import type { NutritionTargets, NutritionTotals } from '@repo/api-client'
import { View } from 'react-native'

import { formatNumber } from '../../lib/format'
import { Body, Mono, ProgressBar } from '../ui'

const ROWS = [
  { key: 'kcal', label: 'Kalori', unit: 'kcal' },
  { key: 'protein_g', label: 'Protein', unit: 'g' },
  { key: 'carb_g', label: 'Karbonhidrat', unit: 'g' },
  { key: 'fat_g', label: 'Yağ', unit: 'g' },
] as const

interface MacroBarsProps {
  totals: NutritionTotals
  targets: NutritionTargets | null
}

export function MacroBars({ totals, targets }: MacroBarsProps) {
  return (
    <View style={{ gap: 18 }}>
      {ROWS.map(({ key, label, unit }) => {
        const value = totals[key]
        const target = targets?.[key] ?? null
        return (
          <View key={key} style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                columnGap: 12,
              }}
            >
              <Body variant="bodyStrong">{label}</Body>
              <Mono variant="monoSm" color="textSecondary">
                <Mono variant="monoMd">{formatNumber(value, 0)}</Mono>
                {target === null ? ` ${unit}, hedef yok` : ` / ${formatNumber(target, 0)} ${unit}`}
              </Mono>
            </View>
            {target !== null && target > 0 ? <ProgressBar value={value} max={target} /> : null}
          </View>
        )
      })}
    </View>
  )
}
