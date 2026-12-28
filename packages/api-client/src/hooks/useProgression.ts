'use client'

// Weight progression suggestions. The rule is in `@repo/domain`; suggestions are computed
// from the logged sets and never stored. The coach's decision is stored, so a dismissed
// suggestion stays away until there is a newer workout.

import { suggestProgression, type ProgressionSuggestion } from '@repo/domain'
import type { Tables, WorkoutLog } from '@repo/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'

import { useSupabaseClient } from '../context'
import { toLocalIsoDate } from '../date'
import { useNotifier } from '../notify'
import { queryKeyRoots, queryKeys } from '../query/keys'
import { wrapSupabaseError } from '../query/supabase-error'
import { useWorkoutLogs } from './useWorkoutLogs'
import { useWorkoutPlanExercises, type PlanExerciseRow } from './useWorkoutSession'

export type ProgressionDecision = Tables<'progression_decisions'>

export interface ExerciseSuggestion extends ProgressionSuggestion {
  exerciseName: string
}

const nameKey = (name: string): string => name.trim().toLocaleLowerCase('tr-TR')

/** Pure: joins the active plan, the logged sets and earlier decisions into open suggestions. */
export function buildSuggestions(
  plan: readonly PlanExerciseRow[],
  logs: readonly WorkoutLog[],
  decisions: readonly Pick<ProgressionDecision, 'exercise_name' | 'evidence_at'>[]
): ExerciseSuggestion[] {
  const suggestions: ExerciseSuggestion[] = []
  const seen = new Set<string>()

  for (const row of plan) {
    const name = row.name?.trim()
    if (!name || seen.has(nameKey(name))) continue
    seen.add(nameKey(name))

    const suggestion = suggestProgression(
      logs
        .filter((log) => nameKey(log.exercise_name) === nameKey(name))
        .map((log) => ({
          weightKg: log.weight_kg,
          reps: log.reps,
          rpe: log.rpe,
          setType: log.set_type,
          sessionKey: log.session_id ?? toLocalIsoDate(new Date(log.created_at)),
          loggedAt: log.created_at,
        })),
      { sets: row.target_sets, reps: row.target_reps }
    )
    if (!suggestion) continue

    const decided = decisions.some(
      (decision) =>
        nameKey(decision.exercise_name) === nameKey(name) &&
        Date.parse(decision.evidence_at) >= Date.parse(suggestion.evidenceAt)
    )
    const current = row.target_weight_kg
    const alreadySet =
      current !== null &&
      (suggestion.direction === 'increase'
        ? current >= suggestion.toWeightKg
        : current <= suggestion.toWeightKg)
    if (!decided && !alreadySet) suggestions.push({ ...suggestion, exerciseName: name })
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

  const suggestions = useMemo(
    // Wait for all three: without the decisions a dismissed suggestion would flash back.
    () =>
      plan.data && logs.data && decisions.data
        ? buildSuggestions(plan.data, logs.data, decisions.data)
        : [],
    [plan.data, logs.data, decisions.data]
  )

  return {
    suggestions,
    isLoading: plan.isLoading || logs.isLoading || decisions.isLoading,
    error: plan.error ?? logs.error ?? decisions.error,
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
      notify.error(`Öneri kaydedilemedi: ${error.message}`)
    },
  })
}
