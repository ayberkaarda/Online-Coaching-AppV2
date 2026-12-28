// One day of the program: exercises with sets, reps and the target, or the coach's free text.

import type { PlanExerciseRow } from '@repo/api-client'
import { rpeToPercent } from '@repo/domain'
import { DAY_NAMES, type DayName } from '@repo/types'
import { StyleSheet, View } from 'react-native'

import { formatNumber } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { Body, Heading, Mono } from '../ui'

export interface PlanDayRows {
  day: DayName
  rows: PlanExerciseRow[]
}

/** Days that have something in them, Monday first, rows in the coach's order. */
export function groupPlanByDay(rows: readonly PlanExerciseRow[] | undefined): PlanDayRows[] {
  return DAY_NAMES.map((day) => ({
    day,
    rows: (rows ?? [])
      .filter((row) => row.day === day && (row.name ?? row.raw_line).trim() !== '')
      .sort((a, b) => a.position - b.position),
  })).filter((group) => group.rows.length > 0)
}

/** "57,5 kg", "%75" or "RPE 8, yaklaşık %70"; percentages are of the one-rep maximum. */
function targetText(row: PlanExerciseRow): string | null {
  const parts: string[] = []
  if (row.target_weight_kg !== null) parts.push(`${formatNumber(row.target_weight_kg)} kg`)
  if (row.target_percent_1rm !== null) {
    parts.push(`maksimumun %${formatNumber(row.target_percent_1rm, 0)}’i`)
  }
  if (row.target_rpe !== null) {
    // `rpeToPercent` accepts 1-10 only.
    const percent =
      row.target_percent_1rm === null &&
      row.target_reps !== null &&
      row.target_rpe >= 1 &&
      row.target_rpe <= 10
        ? `, yaklaşık %${formatNumber(rpeToPercent(row.target_rpe, row.target_reps), 0)}`
        : ''
    parts.push(`RPE ${formatNumber(row.target_rpe, 1)}${percent}`)
  }
  return parts.length > 0 ? parts.join(', ') : null
}

interface PlanDayProps {
  group: PlanDayRows
  isToday: boolean
}

export function PlanDay({ group, isToday }: PlanDayProps) {
  const theme = useTheme()
  return (
    <View>
      <View style={styles.title}>
        <Heading variant="displayMd">{group.day}</Heading>
        {isToday ? (
          <Body variant="bodySmStrong" color="accent">
            Bugün
          </Body>
        ) : null}
      </View>
      {group.rows.map((row) => {
        const structured = row.name?.trim() && row.target_sets && row.target_reps
        const target = targetText(row)
        return (
          <View key={row.id} style={[styles.row, { borderTopColor: theme.colors.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Body>{structured ? row.name : row.raw_line.trim()}</Body>
              {target ? (
                <Body variant="bodySm" color="textSecondary">
                  {target}
                </Body>
              ) : null}
            </View>
            {structured ? (
              <Mono accessibilityLabel={`${row.target_sets} set, ${row.target_reps} tekrar`}>
                {`${row.target_sets} × ${row.target_reps}`}
              </Mono>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
})
