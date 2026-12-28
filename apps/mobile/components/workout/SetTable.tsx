// The sets of one exercise: what is in, what is being entered, what is still planned, each
// next to the same set of last time. The brand row slides to the next line when a set is
// saved; that is the confirmation, no message is needed.

import { rirToRpe } from '@repo/domain'
import type { WorkoutLog } from '@repo/types'
import { useEffect } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { formatNumber } from '../../lib/format'
import { duration, easing } from '../../lib/motion'
import { useTheme, type ColorToken } from '../../lib/theme'
import { useReducedMotion } from '../../lib/useReducedMotion'
import type { EffortScale, LoggedSet, SetValues } from '../../lib/workout/session'
import { Body, Mono } from '../ui'

const COLUMNS = [14, 31, 19, 19, 17] as const

interface SetTableProps {
  logged: LoggedSet[]
  planned: number
  previous: WorkoutLog[]
  /** The set being entered, or `null` when the exercise is finished. */
  draft: SetValues | null
  scale: EffortScale
  rowHeight: number
}

interface Row {
  key: string
  label: string
  previous: string
  weight: string
  reps: string
  effort: string
  state: 'logged' | 'active' | 'planned'
}

const kg = (value: number | null | undefined): string =>
  value === null || value === undefined ? '–' : formatNumber(value)

function previousText(log: WorkoutLog | undefined): string {
  if (!log) return '–'
  return log.weight_kg === null
    ? `${log.reps} tekrar`
    : `${formatNumber(log.weight_kg)} × ${log.reps}`
}

/** A set entered on the other scale is converted: RPE = 10 − RIR. */
function effortText(
  rpe: number | null | undefined,
  rir: number | null | undefined,
  scale: EffortScale
): string {
  const own = scale === 'rpe' ? rpe : rir
  const other = scale === 'rpe' ? rir : rpe
  const value = own ?? (other === null || other === undefined ? null : rirToRpe(other))
  return value === null ? '–' : formatNumber(value)
}

function buildRows({
  logged,
  planned,
  previous,
  draft,
  scale,
}: Omit<SetTableProps, 'rowHeight'>): Row[] {
  let number = 0
  const rows: Row[] = logged.map(({ row }) => {
    const warmup = row.set_type === 'warmup'
    if (!warmup) number += 1
    return {
      key: row.client_mutation_id,
      label: warmup ? 'Is.' : String(number),
      previous: warmup ? '' : previousText(previous[number - 1]),
      weight: kg(row.weight_kg),
      reps: String(row.reps),
      effort: effortText(row.rpe, row.rir, scale),
      state: 'logged',
    }
  })
  if (draft) {
    const warmup = draft.setType === 'warmup'
    if (!warmup) number += 1
    rows.push({
      key: 'active',
      label: warmup ? 'Is.' : String(number),
      previous: warmup ? '' : previousText(previous[number - 1]),
      weight: kg(draft.weightKg),
      reps: String(draft.reps),
      effort: draft.effort === null ? '–' : formatNumber(draft.effort),
      state: 'active',
    })
  }
  while (number < planned) {
    number += 1
    rows.push({
      key: `planned-${number}`,
      label: String(number),
      previous: previousText(previous[number - 1]),
      weight: '',
      reps: '',
      effort: '',
      state: 'planned',
    })
  }
  return rows
}

function rowLabel(row: Row, scale: EffortScale): string {
  const name = row.label === 'Is.' ? 'Isınma seti' : `${row.label}. set`
  const before = row.previous && row.previous !== '–' ? `, geçen sefer ${row.previous}` : ''
  if (row.state === 'planned') return `${name}, sırada${before}`
  const effort = row.effort === '–' ? '' : `, ${scale.toUpperCase()} ${row.effort}`
  const weight = row.weight === '–' ? '' : `${row.weight} kilogram, `
  return `${name}${row.state === 'active' ? ', giriliyor' : ''}, ${weight}${row.reps} tekrar${effort}${before}`
}

export function SetTable({ rowHeight, ...props }: SetTableProps) {
  const theme = useTheme()
  const reducedMotion = useReducedMotion()
  const { fontScale } = useWindowDimensions()
  const height = Math.round(rowHeight * Math.min(Math.max(1, fontScale), 1.4))
  const rows = buildRows(props)
  const activeIndex = rows.findIndex((row) => row.state === 'active')
  const top = useSharedValue(activeIndex * height)

  useEffect(() => {
    if (activeIndex < 0) return
    const target = activeIndex * height
    top.value = reducedMotion
      ? target
      : withTiming(target, { duration: duration.settle, easing: easing.standard })
  }, [activeIndex, height, reducedMotion, top])

  const highlight = useAnimatedStyle(() => ({ transform: [{ translateY: top.value }] }))

  const header = ['Set', 'Geçen sefer', 'Kg', 'Tekrar', props.scale.toUpperCase()]

  return (
    <View>
      <View
        style={styles.row}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {header.map((text, index) => (
          <Body
            key={text}
            variant="caption"
            color="textSecondary"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={[styles.cell, { width: `${COLUMNS[index] ?? 0}%`, paddingVertical: 6 }]}
          >
            {text}
          </Body>
        ))}
      </View>
      <View>
        {activeIndex >= 0 ? (
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                bottom: undefined,
                height,
                borderRadius: theme.radius.control,
                backgroundColor: theme.colors.brandSurface,
              },
              highlight,
            ]}
          />
        ) : null}
        {rows.map((row) => {
          const active = row.state === 'active'
          const color: ColorToken = active
            ? 'brandContrast'
            : row.state === 'planned'
              ? 'textSecondary'
              : 'textPrimary'
          const cells = [row.label, row.previous, row.weight, row.reps, row.effort]
          return (
            <View
              key={row.key}
              accessible
              accessibilityLabel={rowLabel(row, props.scale)}
              style={[styles.row, { height }]}
            >
              {cells.map((text, index) => (
                <Mono
                  key={index}
                  color={index === 1 && !active ? 'textSecondary' : color}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  maxFontSizeMultiplier={1.4}
                  style={[
                    styles.cell,
                    {
                      width: `${COLUMNS[index] ?? 0}%`,
                      // "387,5 × 100" has to fit its column on a small phone; it is never cut.
                      fontSize: text.length > 9 ? 14 : theme.typography.monoMd.fontSize,
                      fontFamily: active
                        ? theme.fontFamily.bodySemibold
                        : theme.fontFamily.bodyRegular,
                    },
                  ]}
                >
                  {text}
                </Mono>
              ))}
            </View>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  cell: { textAlign: 'center', paddingHorizontal: 2 },
})
