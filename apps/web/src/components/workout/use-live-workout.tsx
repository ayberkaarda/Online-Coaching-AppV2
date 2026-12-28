'use client'

// The guided workout of the day: which set is next, the rest timer and saving the sets.
// `screen` replaces the plan while a workout is running.

import type { JSX } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  isSessionComplete,
  useCreateWorkoutLogs,
  useExercises,
  useWorkoutLogs,
  type WorkoutSetInput,
} from '@repo/api-client'
import {
  rowsToSessionExercises,
  totalPlannedSets,
  useWorkoutPlanExercises,
  type SessionExercise,
} from '@repo/api-client/hooks/useWorkoutSession'
import { previousSets } from '@repo/domain'
import type { DayName, WorkoutPlan } from '@repo/types'

import GymMode, { type GymModeExercise } from '@/components/workout/GymMode'
import { describeSets } from '@/lib/client/describe-sets'
import { LIVE_WORKOUT } from '@/lib/client/sections'
import { useUnsavedWarning } from '@/lib/unsaved'
import { parseDayPlan } from '@/lib/workout-plan'

/** Rest times in seconds; also the full value of the ring. */
const REST_BETWEEN_SETS_SECONDS = 90
const REST_BETWEEN_EXERCISES_SECONDS = 120

export interface LiveWorkoutOptions {
  /** Whose plan is on screen. */
  clientId: string | undefined
  /** Who logs the sets. */
  currentUserId: string | undefined
  today: DayName
}

export interface LiveWorkout {
  /** `draft` is used only when the saved plan has nothing for today. */
  start: (draft?: WorkoutPlan) => void
  screen: JSX.Element | null
}

export function useLiveWorkout({
  clientId,
  currentUserId,
  today,
}: LiveWorkoutOptions): LiveWorkout {
  const exercisesQuery = useExercises()
  const exerciseDB = useMemo(() => exercisesQuery.data ?? [], [exercisesQuery.data])
  const planExercisesQuery = useWorkoutPlanExercises(clientId)
  const logsQuery = useWorkoutLogs(clientId)
  const createWorkoutLogs = useCreateWorkoutLogs()

  // Günün antrenmanı KANONİK kaynaktan gelir: kimlikli plan satırları.
  const todaySessionExercises = useMemo(
    () => rowsToSessionExercises(planExercisesQuery.data, today),
    [planExercisesQuery.data, today]
  )

  // --- Canlı antrenman modu ---------------------------------------------------
  const [isLiveWorkout, setIsLiveWorkout] = useState(false)
  const [liveExercises, setLiveExercises] = useState<SessionExercise[]>([])
  const [currentExIdx, setCurrentExIdx] = useState(0)
  const [currentSet, setCurrentSet] = useState(1)
  const [liveWeight, setLiveWeight] = useState('')
  const [liveReps, setLiveReps] = useState('')
  const [restTime, setRestTime] = useState(0)
  const [restTotal, setRestTotal] = useState(REST_BETWEEN_SETS_SECONDS)
  const [completedSets, setCompletedSets] = useState<WorkoutSetInput[]>([])

  // Sections can change while a workout runs, but closing the page would lose the sets.
  useUnsavedWarning(LIVE_WORKOUT, isLiveWorkout && completedSets.length > 0)

  useEffect(() => {
    if (restTime <= 0) return
    const timer = setInterval(() => setRestTime((prev) => prev - 1), 1000)
    return () => clearInterval(timer)
  }, [restTime])

  const plannedSetCount = totalPlannedSets(liveExercises)

  const startLiveWorkout = (draft?: WorkoutPlan): void => {
    const todaysPlan = draft?.[today] ?? ''

    // Kanonik kaynak plan satırlarıdır; henüz kaydedilmemiş taslak için metin
    // ayrıştırmasına düşülür (o durumda plan bağı — FK — kurulamaz).
    const exercises =
      todaySessionExercises.length > 0 ? todaySessionExercises : parseDayPlan(todaysPlan)

    if (exercises.length === 0) {
      toast.error(
        todaysPlan.trim() === '' || todaysPlan.toLowerCase().includes('dinlenme')
          ? 'Bugün dinlenme günün veya atanmış bir antrenman yok! Kaslarını dinlendir.'
          : 'Antrenman formatı uygun değil.'
      )
      return
    }

    setLiveExercises(exercises)
    setCurrentExIdx(0)
    setCurrentSet(1)
    setCompletedSets([])
    setLiveWeight('')
    setLiveReps('')
    setRestTime(0)
    setRestTotal(REST_BETWEEN_SETS_SECONDS)
    setIsLiveWorkout(true)
  }

  const handleCompleteSet = (): void => {
    const ex = liveExercises[currentExIdx]
    if (!ex) return

    if (!liveWeight || !liveReps) {
      toast.error('Lütfen bu set için kilo ve tekrar gir!')
      return
    }

    // `set_number` OTURUM içindeki sıradır (bkz. useWorkoutLogs.ts): tüm setler
    // tek toplu insert ile yazıldığı için `created_at` onları sıralayamaz.
    setCompletedSets((prev) => [
      ...prev,
      {
        exercise_name: ex.name,
        set_number: prev.length + 1,
        plan_exercise_id: ex.planExerciseId,
        weight_kg: Number.parseFloat(liveWeight),
        reps: Number.parseInt(liveReps, 10),
        rpe: null,
      },
    ])

    if (currentSet < ex.sets) {
      setCurrentSet((prev) => prev + 1)
      setRestTotal(REST_BETWEEN_SETS_SECONDS)
      setRestTime(REST_BETWEEN_SETS_SECONDS)
    } else if (currentExIdx < liveExercises.length - 1) {
      setCurrentExIdx((prev) => prev + 1)
      setCurrentSet(1)
      setRestTotal(REST_BETWEEN_EXERCISES_SECONDS)
      setRestTime(REST_BETWEEN_EXERCISES_SECONDS)
      setLiveWeight('')
    } else {
      // KUTLAMA ANI (AC-1.6.7 işaretli nokta #1): görsel karşılığı artık
      // ADR-0017'nin imza öğesidir — `GymMode` bitiş sahnesinde `LoopRing`
      // kapanır ve Kapanış yeşiline döner. Emoji kullanılmaz (ADR-0016);
      // toast yalnızca ekran okuyucu/duyuru kanalıdır.
      toast.success('İNANILMAZ! Bugünün tüm hareketlerini tamamladın!')
      setCurrentExIdx((prev) => prev + 1)
      setRestTime(0)
    }
  }

  const finishLiveWorkout = async (): Promise<void> => {
    if (completedSets.length === 0 || !currentUserId) {
      setIsLiveWorkout(false)
      return
    }

    // OTURUM DAMGASI: yalnızca TÜM planlı setler girildiyse basılır ve
    // `buildWorkoutLogRows` onu satırların TAMAMINA aynen yazar. Yarım bırakılan
    // antrenmanda damga NULL kalır — "set girildi, antrenman bitirilmedi".
    const completedAt = isSessionComplete(completedSets.length, plannedSetCount)
      ? new Date().toISOString()
      : null

    // Başarı/hata toast'ı hook içinde gösterilir.
    await createWorkoutLogs.mutateAsync({
      clientId: currentUserId,
      sets: completedSets,
      completedAt,
    })
    setIsLiveWorkout(false)
  }

  if (!isLiveWorkout) return { start: startLiveWorkout, screen: null }

  const planExerciseIds = liveExercises.flatMap((exercise) => exercise.planExerciseId ?? [])
  const gymExercises: GymModeExercise[] = liveExercises.map((exercise) => {
    const details = exerciseDB.find(
      (candidate) => candidate.name.toLowerCase() === exercise.name.toLowerCase()
    )
    return {
      planExerciseId: exercise.planExerciseId,
      name: exercise.name,
      sets: exercise.sets,
      reps: exercise.reps,
      videoUrl: exercise.videoUrl,
      gifSrc: details?.image ?? null,
      animatedGifSrc: details?.gif_url ?? null,
      equipment: details?.equipment ?? null,
      targetWeightKg: exercise.weightKg,
      lastTime: describeSets(previousSets(logsQuery.data, exercise, planExerciseIds)),
    }
  })

  return {
    start: startLiveWorkout,
    screen: (
      <GymMode
        dayLabel={today}
        exercises={gymExercises}
        currentIndex={currentExIdx}
        currentSet={currentSet}
        restSeconds={restTime}
        restTotalSeconds={restTotal}
        completedSetCount={completedSets.length}
        plannedSetCount={plannedSetCount}
        weight={liveWeight}
        reps={liveReps}
        isSaving={createWorkoutLogs.isPending}
        onWeightChange={setLiveWeight}
        onRepsChange={setLiveReps}
        onCompleteSet={handleCompleteSet}
        onSkipRest={() => setRestTime(0)}
        onFinish={() => void finishLiveWorkout()}
      />
    ),
  }
}
