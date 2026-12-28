// Collects everything "Bugün" needs from the shared hooks and hands it to the pure rules in
// `@repo/domain`.

import {
  rowsToSessionExercises,
  sumNutritionLogsForDate,
  summarizeMetric,
  useFormChecks,
  useNutritionLogs,
  useNutritionTargets,
  useProfile,
  useProgressTrend,
  useUnreadMessages,
  useWorkoutLogs,
  useWorkoutPlanExercises,
  useWorkoutSessions,
  type SessionExercise,
} from '@repo/api-client'
import { toLocalIsoDate } from '@repo/api-client/date'
import { buildTodayTasks, buildWeek, type TodayTask, type WeekDay } from '@repo/domain'

import { dayNameOf, daysBetween, parseDay } from './format'
import { useActiveWorkout, useFinishedWorkout } from './workout/activeWorkout'
import type { ActiveWorkout } from './workout/session'

export interface Today {
  loading: boolean
  failed: boolean
  retry: () => void
  streak: number
  week: WeekDay[]
  tasks: TodayTask[]
  openCount: number
  workout: {
    active: ActiveWorkout | null
    /** Working sets of a workout finished today; `null` when there is none. */
    finishedSets: number | null
    exercises: SessionExercise[]
    /** Lines the coach wrote as free text for today, e.g. "Dinlenme". */
    notes: string[]
    /** `null` when the plan could not be loaded: then nothing is said about it. */
    hasPlan: boolean | null
  }
}

export function useToday(userId: string | undefined): Today {
  const now = new Date()
  const profile = useProfile(userId)
  const plan = useWorkoutPlanExercises(userId)
  const logs = useWorkoutLogs(userId)
  const sessions = useWorkoutSessions(userId)
  const targets = useNutritionTargets(userId)
  const meals = useNutritionLogs(userId)
  const unread = useUnreadMessages(userId)
  const forms = useFormChecks(userId)
  const trend = useProgressTrend(userId)
  const active = useActiveWorkout(userId)
  const finished = useFinishedWorkout(userId)

  const queries = [profile, plan, logs, sessions, targets, meals, unread, forms, trend]
  const day = dayNameOf(now)
  const exercises = rowsToSessionExercises(plan.data, day)
  const structured = new Set(exercises.map((exercise) => exercise.planExerciseId))
  const notes = (plan.data ?? [])
    .filter((row) => row.day === day && !structured.has(row.id) && row.raw_line.trim() !== '')
    .sort((a, b) => a.position - b.position)
    .map((row) => row.raw_line.trim())

  const isToday = (iso: string) => daysBetween(new Date(iso), now) === 0
  const finishedToday = sessions.data?.find((item) => item.ended_at && isToday(item.ended_at))
  const finishedSets = finishedToday
    ? (logs.data ?? []).filter(
        (log) => log.session_id === finishedToday.id && log.set_type !== 'warmup'
      ).length
    : finished && isToday(finished.endedAt)
      ? finished.setCount
      : null

  const lastForm = forms.data?.[0]
  const tasks = buildTodayTasks({
    now,
    targets: targets.isSuccess ? targets.data : undefined,
    totals: meals.data ? sumNutritionLogsForDate(meals.data, toLocalIsoDate(now)) : undefined,
    unread: unread.data
      ? { count: unread.data.count, text: unread.data.latest?.message ?? null }
      : undefined,
    lastForm: forms.data
      ? lastForm
        ? { createdAt: lastForm.created_at, status: lastForm.status }
        : null
      : undefined,
    lastWeight: trend.data ? summarizeMetric(trend.data, 'weight_kg').last : undefined,
  })

  const week = buildWeek(
    [
      ...(sessions.data ?? []).flatMap((item) => (item.ended_at ? [new Date(item.ended_at)] : [])),
      ...(meals.data ?? []).map((item) => parseDay(item.log_date)),
      ...(forms.data ?? []).map((item) => new Date(item.created_at)),
      ...(trend.data?.points ?? [])
        .filter((point) => point.weight_kg !== null)
        .map((point) => parseDay(point.date)),
      ...(finished ? [new Date(finished.endedAt)] : []),
    ],
    now
  )

  const workoutOpen = active !== null || (exercises.length > 0 && finishedSets === null)

  return {
    loading: queries.some((query) => query.isLoading),
    failed: queries.some((query) => query.isError && query.data === undefined),
    retry: () => {
      for (const query of queries) if (query.isError) void query.refetch()
    },
    streak: profile.data?.current_streak ?? 0,
    week,
    tasks,
    openCount: tasks.filter((task) => !task.done).length + (workoutOpen ? 1 : 0),
    workout: {
      active,
      finishedSets,
      exercises,
      notes,
      hasPlan: plan.data ? plan.data.length > 0 : null,
    },
  }
}
