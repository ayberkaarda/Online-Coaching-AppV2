// Ends the workout. The difficulty is optional; tapping the chosen number again clears it.

import { totalPlannedSets } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'

import { useTheme } from '../../lib/theme'
import { countedSets, plannedSetsDone, type ActiveWorkout } from '../../lib/workout/session'
import { Body, Button, Mono, PressableScale, Sheet } from '../ui'

const LEVELS = Array.from({ length: 10 }, (_, index) => index + 1)

interface FinishSheetProps {
  visible: boolean
  onClose: () => void
  workout: ActiveWorkout
  onFinish: (difficulty: number | null) => void
}

export function FinishSheet({ visible, onClose, workout, onFinish }: FinishSheetProps) {
  const theme = useTheme()
  const [difficulty, setDifficulty] = useState<number | null>(null)
  const planned = totalPlannedSets(workout.exercises)
  const done = plannedSetsDone(workout)
  const count = countedSets(workout.sets)

  return (
    <Sheet visible={visible} onClose={onClose} title="Antrenmanı bitir">
      <Body color="textSecondary">
        {count === 0
          ? workout.sets.length > 0
            ? 'Yalnızca ısınma seti girdin. Yine de bitirebilirsin.'
            : 'Henüz set girmedin. Yine de bitirebilirsin.'
          : planned > done
            ? `Planlanan ${planned} setten ${done} tanesini girdin.`
            : `${count} set girdin.`}
      </Body>
      <View style={{ gap: 10 }}>
        <Body variant="bodyStrong">Ne kadar zordu? (isteğe bağlı)</Body>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Zorluk, 1 çok kolay, 10 çok zor"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
        >
          {LEVELS.map((level) => {
            const selected = level === difficulty
            return (
              <PressableScale
                key={level}
                onPress={() => setDifficulty(selected ? null : level)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                accessibilityLabel={String(level)}
                style={{
                  flexBasis: '17%',
                  flexGrow: 1,
                  height: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.radius.control,
                  backgroundColor: selected ? theme.colors.textPrimary : theme.colors.surfaceSunken,
                }}
              >
                <Mono color={selected ? 'bg' : 'textPrimary'}>{level}</Mono>
              </PressableScale>
            )
          })}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Body variant="caption" color="textSecondary">
            Çok kolay
          </Body>
          <Body variant="caption" color="textSecondary">
            Çok zor
          </Body>
        </View>
      </View>
      <Button title="Antrenmanı bitir" size="lg" onPress={() => onFinish(difficulty)} />
    </Sheet>
  )
}
