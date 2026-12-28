// Seven squares, Monday to Sunday. A square is filled when something was logged that day.

import { View } from 'react-native'

import { formatNumber } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import type { WeekDay } from '../../lib/today'
import { Body } from '../ui'

interface WeekStripProps {
  week: WeekDay[]
  /** Consecutive days with a form check, as the server counts them. */
  streak: number
}

export function WeekStrip({ week, streak }: WeekStripProps) {
  const theme = useTheme()
  const count = week.filter((day) => day.state === 'done').length
  const summary = `Bu hafta ${count} gün kayıt girdin`

  return (
    <View
      accessible
      accessibilityLabel={
        streak > 0 ? `${summary}. Form serisi ${formatNumber(streak)} gün` : summary
      }
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <View>
        <Body variant="bodySmStrong">{`Bu hafta ${count} gün`}</Body>
        {streak > 0 ? (
          <Body
            variant="caption"
            color="textSecondary"
          >{`Form serisi ${formatNumber(streak)} gün`}</Body>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {week.map((day) => {
          const done = day.state === 'done'
          return (
            <View
              key={day.label}
              style={{
                width: 31,
                height: 31,
                borderRadius: theme.radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? theme.colors.success : theme.colors.surfaceSunken,
                borderWidth: day.isToday ? 2 : 0,
                borderColor: theme.colors.accent,
              }}
            >
              <Body
                variant="caption"
                color={done ? 'accentContrast' : day.isToday ? 'accent' : 'textSecondary'}
                maxFontSizeMultiplier={1.2}
              >
                {day.label}
              </Body>
            </View>
          )
        })}
      </View>
    </View>
  )
}
