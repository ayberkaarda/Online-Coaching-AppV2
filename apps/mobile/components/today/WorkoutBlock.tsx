// Today's session: the one brand-coloured block of the page, edge to edge, with the only
// large button. It turns into "go back" while a workout is running.

import { totalPlannedSets, type SessionExercise } from '@repo/api-client'
import { View } from 'react-native'

import { useTheme } from '../../lib/theme'
import { countedSets, plannedSetsDone, type ActiveWorkout } from '../../lib/workout/session'
import { bleed, Body, Button, Heading, Mono } from '../ui'

const VISIBLE_EXERCISES = 6

interface WorkoutBlockProps {
  exercises: SessionExercise[]
  active: ActiveWorkout | null
  onPress: () => void
}

export function WorkoutBlock({ exercises, active, onPress }: WorkoutBlockProps) {
  const theme = useTheme()
  const list = active ? active.exercises : exercises
  const planned = totalPlannedSets(list)
  const hidden = list.length > VISIBLE_EXERCISES ? list.length - (VISIBLE_EXERCISES - 1) : 0
  const visible = hidden > 0 ? list.slice(0, VISIBLE_EXERCISES - 1) : list
  const setText = active
    ? planned > 0
      ? `${plannedSetsDone(active)} / ${planned} set`
      : `${countedSets(active.sets)} set`
    : `${planned} set`

  return (
    <View
      style={[
        bleed,
        {
          backgroundColor: theme.colors.brandSurface,
          paddingVertical: theme.spacing.xl,
          gap: theme.spacing.lg,
        },
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          columnGap: 12,
        }}
      >
        <Heading color="brandContrast">
          {active ? 'Antrenman sürüyor' : 'Bugünkü antrenman'}
        </Heading>
        <Mono variant="monoSm" color="brandContrast">
          {setText}
        </Mono>
      </View>

      {visible.length > 0 ? (
        <View style={{ gap: 6 }}>
          {visible.map((exercise, index) => (
            <View
              key={exercise.planExerciseId ?? index}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}
            >
              <Body color="brandContrast" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>
                {exercise.name}
              </Body>
              {exercise.sets > 0 ? (
                <Mono
                  color="brandContrast"
                  style={{ fontFamily: theme.fontFamily.bodyRegular, flexShrink: 0 }}
                  accessibilityLabel={`${exercise.sets} set, ${exercise.reps} tekrar`}
                >
                  {`${exercise.sets} × ${exercise.reps}`}
                </Mono>
              ) : null}
            </View>
          ))}
          {hidden > 0 ? <Body color="brandContrast">{`ve ${hidden} hareket daha`}</Body> : null}
        </View>
      ) : null}

      <Button
        title={active ? 'Antrenmana dön' : 'Antrenmana başla'}
        variant="onBrand"
        size="lg"
        onPress={onPress}
      />
    </View>
  )
}
