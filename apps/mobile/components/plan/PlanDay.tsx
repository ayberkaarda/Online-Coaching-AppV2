// One day of the program: exercises with sets, reps and the target, or the coach's free text.

import type { PlanExerciseRow } from '@repo/api-client'
import { targetText } from '@repo/domain'
import { DAY_NAMES, type DayName } from '@repo/types'
import { StyleSheet, View } from 'react-native'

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
