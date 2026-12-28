import {
  groupPlanByDay,
  rowsToSessionExercises,
  useWorkoutPlanExercises,
} from '@repo/api-client'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { PlanDay } from '../../components/plan/PlanDay'
import {
  Button,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  ScreenTitle,
  SkeletonRows,
} from '../../components/ui'
import { dayNameOf } from '../../lib/format'
import { useCurrentUserId } from '../../lib/useCurrentUserId'
import { useRefresh } from '../../lib/useRefresh'
import { startWorkout, useActiveWorkout } from '../../lib/workout/activeWorkout'

// Workout tab: start today's workout, then the whole week as the coach wrote it.
export default function PlanScreen() {
  const router = useRouter()
  const userId = useCurrentUserId()
  const plan = useWorkoutPlanExercises(userId)
  const active = useActiveWorkout(userId)
  const { refreshing, onRefresh } = useRefresh()

  const today = dayNameOf(new Date())
  const exercises = rowsToSessionExercises(plan.data, today)
  const days = groupPlanByDay(plan.data)

  function open() {
    if (!active && userId && exercises.length > 0) startWorkout(userId, exercises)
    router.push('/workout-session')
  }

  return (
    <Screen edgeTop onRefresh={onRefresh} refreshing={refreshing}>
      <ScreenTitle title="Antrenman" />

      {plan.isLoading ? (
        <SkeletonRows rows={6} label="Antrenman planı yükleniyor" />
      ) : plan.isError ? (
        <ErrorState message="Antrenman planı yüklenemedi" onRetry={() => void plan.refetch()} />
      ) : (
        <>
          {active || exercises.length > 0 ? (
            <Button
              title={active ? 'Antrenmana dön' : 'Bugünkü antrenmana başla'}
              size="lg"
              onPress={open}
            />
          ) : null}

          {days.length === 0 ? (
            <EmptyState
              title="Aktif planın yok"
              description="Koçun plan atayınca haftan burada görünür. Bu arada serbest antrenman girebilirsin."
            />
          ) : (
            days.map((group) => (
              <PlanDay key={group.day} group={group} isToday={group.day === today} />
            ))
          )}

          {!active && exercises.length === 0 ? (
            <Button title="Serbest antrenman" variant="secondary" onPress={open} />
          ) : null}
        </>
      )}

      <View>
        <ListRow
          icon="calendar"
          title="Dönemler ve maksimumlar"
          detail="Plan dönemlerin ve tahmini tek tekrar maksimumların"
          onPress={() => router.push('/periodization')}
        />
      </View>
    </Screen>
  )
}
