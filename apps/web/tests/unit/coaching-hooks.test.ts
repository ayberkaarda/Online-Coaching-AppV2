import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useCoachQueue } from '@repo/api-client/hooks/useCoachQueue'
import {
  useDecideProgression,
  useProgressionSuggestions,
  type ExerciseSuggestion,
} from '@repo/api-client/hooks/useProgression'
import { useSaveExerciseVideo } from '@repo/api-client/hooks/useWorkoutSession'
import { useDeleteMesocycle } from '@repo/api-client/hooks/useWorkoutSessions'

import { asSupabaseClient, createHookWrapper } from './test-utils'

const CLIENT = '22222222-2222-2222-2222-222222222222'

interface Reply {
  data: unknown
  error: { message: string; code?: string } | null
}

/** A query builder that accepts any chain and resolves to the reply of its table. */
function fakeSupabase(tables: Record<string, Reply>, rpc = vi.fn()) {
  const calls: { table: string; method: string; args: unknown[] }[] = []
  const from = (table: string) => {
    const reply = tables[table] ?? { data: [], error: null }
    const builder: Record<string, unknown> = {
      then: (resolve: (value: Reply) => unknown) => Promise.resolve(reply).then(resolve),
    }
    for (const method of [
      'select',
      'eq',
      'is',
      'not',
      'order',
      'update',
      'delete',
      'maybeSingle',
    ]) {
      builder[method] = (...args: unknown[]) => {
        calls.push({ table, method, args })
        return builder
      }
    }
    return builder
  }
  return { client: asSupabaseClient({ from, rpc }), calls, rpc }
}

const suggestion: ExerciseSuggestion = {
  exerciseName: 'Squat',
  planExerciseIds: ['p1'],
  days: ['Pazartesi'],
  targetSets: 3,
  targetReps: 8,
  direction: 'increase',
  fromWeightKg: 60,
  toWeightKg: 62.5,
  reason: 'target-met-with-reserve',
  evidenceAt: '2026-01-05T10:02:00Z',
}

describe('useDecideProgression', () => {
  it('sends the plan rows and the weight the coach settled on', async () => {
    const { client, rpc } = fakeSupabase({}, vi.fn().mockResolvedValue({ error: null }))
    const { Wrapper, queryClient } = createHookWrapper({ supabaseClient: client })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useDecideProgression(CLIENT), { wrapper: Wrapper })

    await act(() =>
      result.current.mutateAsync({ suggestion, decision: 'accepted', toWeightKg: 65 })
    )
    expect(rpc).toHaveBeenCalledWith(
      'decide_progression',
      expect.objectContaining({
        p_client_id: CLIENT,
        p_plan_exercise_ids: ['p1'],
        p_to_weight_kg: 65,
        p_evidence_at: suggestion.evidenceAt,
      })
    )
    expect(invalidate).toHaveBeenCalledTimes(3)
  })

  it('reports a decision the database rejected', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: { message: 'Plan değişti', code: 'P0002' } })
    const { client } = fakeSupabase({}, rpc)
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useDecideProgression(CLIENT), { wrapper: Wrapper })
    await act(() =>
      expect(result.current.mutateAsync({ suggestion, decision: 'dismissed' })).rejects.toThrow()
    )
  })
})

describe('useProgressionSuggestions', () => {
  const log = {
    exercise_name: 'Squat',
    weight_kg: 60,
    reps: 8,
    rpe: 7,
    rir: null,
    set_type: 'working',
    session_id: 's1',
    completed_at: null,
    plan_exercise_id: 'p1',
    created_at: '2026-01-05T10:00:00Z',
  }
  const tables = {
    workout_plans: {
      data: {
        workout_plan_exercises: [
          {
            id: 'p1',
            day: 'Pazartesi',
            name: 'Squat',
            target_sets: 1,
            target_reps: 8,
            target_weight_kg: 60,
          },
        ],
      },
      error: null,
    },
    workout_logs: { data: [log], error: null },
    workout_sessions: {
      data: [{ id: 's1', ended_at: '2026-01-05T11:00:00Z', deleted_at: null }],
      error: null,
    },
  }

  it('joins plan, sets, sessions and decisions', async () => {
    const { client } = fakeSupabase(tables)
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useProgressionSuggestions(CLIENT), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.suggestions).toMatchObject([{ exerciseName: 'Squat', toWeightKg: 62.5 }])
  })

  it('shows nothing when the decisions cannot be read', async () => {
    const { client } = fakeSupabase({
      ...tables,
      progression_decisions: { data: null, error: { message: 'no' } },
    })
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useProgressionSuggestions(CLIENT), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.error).toBeTruthy())
    expect(result.current.suggestions).toEqual([])
  })
})

describe('useSaveExerciseVideo', () => {
  it('stores a valid link', async () => {
    const { client, calls } = fakeSupabase({
      workout_plan_exercises: { data: [{ id: 'p1' }], error: null },
    })
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useSaveExerciseVideo(CLIENT), { wrapper: Wrapper })
    await act(() =>
      result.current.mutateAsync({ planExerciseId: 'p1', url: ' https://youtu.be/abc ' })
    )
    expect(calls).toContainEqual({
      table: 'workout_plan_exercises',
      method: 'update',
      args: [{ video_url: 'https://youtu.be/abc' }],
    })
  })

  it('fails when no row was changed', async () => {
    const { client } = fakeSupabase({ workout_plan_exercises: { data: [], error: null } })
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useSaveExerciseVideo(CLIENT), { wrapper: Wrapper })
    await act(() =>
      expect(
        result.current.mutateAsync({ planExerciseId: 'p1', url: 'https://youtu.be/abc' })
      ).rejects.toThrow('artık planda yok')
    )
  })
})

describe('useDeleteMesocycle', () => {
  it('surfaces the refusal to touch an archived plan', async () => {
    const { client } = fakeSupabase({
      mesocycles: { data: null, error: { message: 'Bu plan sürümü arşivlendi.', code: '55000' } },
    })
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useDeleteMesocycle(), { wrapper: Wrapper })
    await act(() => expect(result.current.mutateAsync('m1')).rejects.toThrow('arşivlendi'))
  })
})

describe('useCoachQueue', () => {
  it('reads the list from the database function', async () => {
    const row = { kind: 'form', client_id: CLIENT, client_name: 'A', ref_id: 'f1' }
    const { client, rpc } = fakeSupabase(
      {},
      vi.fn().mockResolvedValue({ data: [row], error: null })
    )
    const { Wrapper } = createHookWrapper({ supabaseClient: client })
    const { result } = renderHook(() => useCoachQueue(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
    expect(rpc.mock.calls[0]?.[0]).toBe('coach_queue')
  })
})
