'use client'

// Weight progression suggestions. The rule is in `@repo/domain`; suggestions are computed
// from the logged sets and never stored. The coach's decision is stored, so a dismissed
// suggestion stays away until there is a newer workout.

import { rirToRpe, suggestProgression, type ProgressionSuggestion } from '@repo/domain'
import type { Tables, WorkoutLog } from '@repo/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'

import { reportFailure } from '../error-text'
import { useSupabaseClient } from '../context'
import { useNotifier } from '../notify'
import { queryKeyRoots, queryKeys } from '../query/keys'
import { wrapSupabaseError } from '../query/supabase-error'
import { useWorkoutLogs } from './useWorkoutLogs'
import { useWorkoutPlanExercises, type PlanExerciseRow } from './useWorkoutSession'
import { useWorkoutSessions } from './useWorkoutSessions'

export type ProgressionDecision = Tables<'progression_decisions'>

export interface ExerciseSuggestion extends ProgressionSuggestion {
  exerciseName: string
  /**
   * The plan rows this suggestion is for. The same exercise can have a heavy and a light
   * day; those get separate suggestions, so use these ids (not the name) as a list key.
   */
  planExerciseIds: string[]
  days: string[]
  targetSets: number | null
  targetReps: number | null
}

const nameKey = (name: string): string => name.trim().toLocaleLowerCase('tr-TR')
/** Pure: joins the active plan, the logged sets and earlier decisions into open suggestions. */
export function buildSuggestions(
  plan: readonly PlanExerciseRow[],
  logs: readonly WorkoutLog[],
  decisions: readonly Pick<
    ProgressionDecision,
    'exercise_name' | 'evidence_at' | 'plan_exercise_ids'
  >[],
  /** Finished, not deleted. Sets of any other session are ignored: a half-done workout would look like a missed target. */
  finishedSessions: readonly { id: string }[]
): ExerciseSuggestion[] {
  const finishedIds = new Set(finishedSessions.map((session) => session.id))
  const finished = logs.filter((log) =>
    log.session_id === null ? log.completed_at !== null : finishedIds.has(log.session_id)
  )

  // exercise -> prescription -> rows
  const exercises = new Map<string, Map<string, PlanExerciseRow[]>>()
  for (const row of plan) {
    if (!row.name?.trim()) continue
    const key = nameKey(row.name)
    const prescriptions = exercises.get(key) ?? new Map<string, PlanExerciseRow[]>()
    const prescription = [
      row.target_sets,
      row.target_reps,
      row.target_weight_kg,
      row.target_rpe,
      row.target_percent_1rm,
    ].join('|')
    prescriptions.set(prescription, [...(prescriptions.get(prescription) ?? []), row])
    exercises.set(key, prescriptions)
  }

  const suggestions: ExerciseSuggestion[] = []
  for (const [key, prescriptions] of exercises) {
    for (const rows of prescriptions.values()) {
      const [row] = rows
      if (!row?.name) continue
      const ids = rows.map((item) => item.id)
      const exerciseLogs = finished.filter(
        (log) =>
          nameKey(log.exercise_name) === key &&
          // With several prescriptions only sets logged against these rows are evidence:
          // a light day must not decide the weight of the heavy day.
          (prescriptions.size === 1 ||
            (log.plan_exercise_id !== null && ids.includes(log.plan_exercise_id)))
      )

      const suggestion = suggestProgression(
        exerciseLogs.map((log) => ({
          weightKg: log.weight_kg,
          reps: log.reps,
          rpe: log.rpe ?? (log.rir === null ? null : rirToRpe(log.rir)),
          setType: log.set_type,
          sessionKey: log.session_id ?? log.completed_at ?? '',
          loggedAt: log.created_at,
        })),
        { sets: row.target_sets, reps: row.target_reps }
      )
      if (!suggestion) continue

      const decided = decisions.some(
        (decision) =>
          nameKey(decision.exercise_name) === key &&
          Date.parse(decision.evidence_at) >= Date.parse(suggestion.evidenceAt) &&
          (prescriptions.size === 1 || decision.plan_exercise_ids.some((id) => ids.includes(id)))
      )
      const current = row.target_weight_kg
      const alreadySet =
        current !== null &&
        (suggestion.direction === 'increase'
          ? current >= suggestion.toWeightKg
          : current <= suggestion.toWeightKg)
      if (decided || alreadySet) continue

      suggestions.push({
        ...suggestion,
        exerciseName: row.name.trim(),
        planExerciseIds: ids,
        days: [...new Set(rows.map((item) => item.day))],
        targetSets: row.target_sets,
        targetReps: row.target_reps,
      })
    }
  }

  return suggestions
}

export function useProgressionDecisions(clientId?: string) {
  const supabase = useSupabaseClient()
  return useQuery({
    queryKey: queryKeys.progressionDecisions(clientId),
    enabled: Boolean(clientId),
    queryFn: async (): Promise<ProgressionDecision[]> => {
      const { data, error } = await supabase
        .from('progression_decisions')
        .select('*')
        .eq('client_id', clientId ?? '')
        .order('decided_at', { ascending: false })
      if (error) throw wrapSupabaseError(error, { table: 'progression_decisions', op: 'select' })
      return data
    },
  })
}

/** Open suggestions for the coach's client page. */
export function useProgressionSuggestions(clientId?: string) {
  const plan = useWorkoutPlanExercises(clientId)
  const logs = useWorkoutLogs(clientId)
  const decisions = useProgressionDecisions(clientId)
  const sessions = useWorkoutSessions(clientId)

  const suggestions = useMemo(
    // Wait for all of them: without the decisions a dismissed suggestion would flash back.
    () =>
      plan.data && logs.data && decisions.data && sessions.data
        ? buildSuggestions(plan.data, logs.data, decisions.data, sessions.data)
        : [],
    [plan.data, logs.data, decisions.data, sessions.data]
  )

  /** Reads all four inputs again and returns what they suggest now. Throws when one fails. */
  async function refresh(): Promise<ExerciseSuggestion[]> {
    const options = { throwOnError: true }
    const [planNow, logsNow, decisionsNow, sessionsNow] = await Promise.all([
      plan.refetch(options),
      logs.refetch(options),
      decisions.refetch(options),
      sessions.refetch(options),
    ])
    return buildSuggestions(
      planNow.data ?? [],
      logsNow.data ?? [],
      decisionsNow.data ?? [],
      sessionsNow.data ?? []
    )
  }

  return {
    suggestions,
    refresh,
    isLoading: plan.isLoading || logs.isLoading || decisions.isLoading || sessions.isLoading,
    error: plan.error ?? logs.error ?? decisions.error ?? sessions.error,
  }
}

export interface DecideProgressionInput {
  suggestion: ExerciseSuggestion
  decision: 'accepted' | 'dismissed'
  /** The coach may change the weight before accepting. Defaults to the suggestion. */
  toWeightKg?: number
}

export function useDecideProgression(clientId: string) {
  const supabase = useSupabaseClient()
  const notify = useNotifier()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      suggestion,
      decision,
      toWeightKg,
    }: DecideProgressionInput): Promise<void> => {
      const { error } = await supabase.rpc('decide_progression', {
        p_client_id: clientId,
        p_exercise_name: suggestion.exerciseName,
        p_decision: decision,
        p_from_weight_kg: suggestion.fromWeightKg,
        p_to_weight_kg: toWeightKg ?? suggestion.toWeightKg,
        p_evidence_at: suggestion.evidenceAt,
        p_plan_exercise_ids: suggestion.planExerciseIds,
      })
      if (error) throw wrapSupabaseError(error, { table: 'decide_progression', op: 'insert' })
    },
    onSuccess: (_result, { decision }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.progressionDecisions(clientId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.workoutPlan(clientId) })
      if (decision === 'accepted') {
        void queryClient.invalidateQueries({ queryKey: queryKeyRoots.notifications })
        notify.success('Yeni hedef plana işlendi, danışana bildirildi.')
      }
    },
    onError: (error: Error) => {
      reportFailure(notify, 'Öneri kaydedilemedi', error)
    },
  })
}
