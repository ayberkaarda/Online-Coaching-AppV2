'use client'

// Otomatik plan üretimleri (kural tabanlı backend — ADR-0021, LLM yoktur).
// İstekler kendi /api/ai/* proxy route'larımıza gider.

import { useMutation } from '@tanstack/react-query'

import { reportFailure } from '../error-text'
import { generateDietPlan, generateWorkoutPlan, getRecommendations } from '../api/ai'
import { useSupabaseClient } from '../context'
import { useNotifier } from '../notify'
import type {
  DietGenerateInput,
  DietGenerateResult,
  RecommendationInput,
  RecommendationResult,
  WorkoutGenerateInput,
  WorkoutGenerateResult,
} from '../api/types'

export function useGenerateWorkout() {
  const supabase = useSupabaseClient()
  const notify = useNotifier()

  return useMutation<WorkoutGenerateResult, Error, WorkoutGenerateInput>({
    mutationFn: (input) => generateWorkoutPlan(supabase, input),
    onSuccess: () => {
      notify.success('Antrenman programı oluşturuldu.')
    },
    onError: (error) => {
      reportFailure(notify, 'Program oluşturulamadı', error)
    },
  })
}

export function useGenerateDiet() {
  const supabase = useSupabaseClient()
  const notify = useNotifier()

  return useMutation<DietGenerateResult, Error, DietGenerateInput>({
    mutationFn: (input) => generateDietPlan(supabase, input),
    onSuccess: () => {
      notify.success('Beslenme programı oluşturuldu.')
    },
    onError: (error) => {
      reportFailure(notify, 'Beslenme programı oluşturulamadı', error)
    },
  })
}

export function useRecommendations() {
  const supabase = useSupabaseClient()
  const notify = useNotifier()

  return useMutation<RecommendationResult, Error, RecommendationInput>({
    mutationFn: (input) => getRecommendations(supabase, input),
    onSuccess: () => {
      notify.success('Öneriler güncellendi.')
    },
    onError: (error) => {
      reportFailure(notify, 'Öneriler alınamadı', error)
    },
  })
}
