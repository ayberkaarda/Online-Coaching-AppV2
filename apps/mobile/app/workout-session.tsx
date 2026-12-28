import { rowsToSessionExercises, useWorkoutLogs, useWorkoutPlanExercises } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { ActiveSession } from '../components/workout/ActiveSession'
import { StartWorkout } from '../components/workout/StartWorkout'
import { dayNameOf } from '../lib/format'
import { useTheme } from '../lib/theme'
import { useCurrentUserId } from '../lib/useCurrentUserId'
import { useActiveWorkout } from '../lib/workout/activeWorkout'

// Workout screen. The running workout and every write live in `lib/workout`; this file only
// decides between the start view and the set screen.
export default function WorkoutSessionScreen() {
  const theme = useTheme()
  const router = useRouter()
  const userId = useCurrentUserId()
  const plan = useWorkoutPlanExercises(userId)
  const logs = useWorkoutLogs(userId)
  const workout = useActiveWorkout(userId)
  const [closing, setClosing] = useState(false)

  // Finishing leaves the screen; without this the start view would flash on the way out.
  if (closing || !userId) return <View style={{ flex: 1, backgroundColor: theme.colors.bg }} />

  if (!workout) {
    return (
      <StartWorkout
        userId={userId}
        exercises={rowsToSessionExercises(plan.data, dayNameOf(new Date()))}
        loading={plan.isLoading}
        onRetry={plan.isError ? () => void plan.refetch() : undefined}
      />
    )
  }

  return (
    <ActiveSession
      workout={workout}
      logs={logs.data}
      planExerciseIds={(plan.data ?? []).map((row) => row.id)}
      onClose={() => {
        setClosing(true)
        if (router.canGoBack()) router.back()
        else router.replace('/')
      }}
    />
  )
}
