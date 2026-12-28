// Shown when no workout is running: today's list with one start button, and the free workout.

import type { SessionExercise } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { startWorkout } from '../../lib/workout/activeWorkout'
import { toWorkoutExercise } from '../../lib/workout/session'
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  Screen,
  ScreenTitle,
  SkeletonRows,
} from '../ui'
import { exerciseTarget } from './ExerciseSheet'

interface StartWorkoutProps {
  userId: string
  exercises: SessionExercise[]
  loading: boolean
  onRetry?: () => void
}

export function StartWorkout({ userId, exercises, loading, onRetry }: StartWorkoutProps) {
  const router = useRouter()
  return (
    <Screen edgeTop>
      <IconButton
        name="arrow-left"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityLabel="Geri"
        style={{ marginLeft: -11, marginBottom: -12 }}
      />
      <ScreenTitle title="Antrenman" />
      {loading ? (
        <SkeletonRows rows={5} label="Bugünün programı yükleniyor" />
      ) : onRetry ? (
        <ErrorState message="Bugünün programı yüklenemedi" onRetry={onRetry} />
      ) : exercises.length === 0 ? (
        <EmptyState
          title="Bugün programda hareket yok"
          description="Serbest antrenman başlatıp hareketleri kendin ekleyebilirsin."
        />
      ) : (
        <View>
          {exercises.map((exercise, index) => (
            <ListRow
              key={exercise.planExerciseId ?? index}
              divided={index > 0}
              title={exercise.name}
              detail={exerciseTarget(toWorkoutExercise(exercise))}
            />
          ))}
        </View>
      )}
      <View style={{ gap: 12 }}>
        {exercises.length > 0 ? (
          <Button
            title="Antrenmana başla"
            size="lg"
            onPress={() => startWorkout(userId, exercises)}
          />
        ) : null}
        <Button
          title="Serbest antrenman başlat"
          variant="secondary"
          onPress={() => startWorkout(userId, [])}
        />
      </View>
    </Screen>
  )
}
