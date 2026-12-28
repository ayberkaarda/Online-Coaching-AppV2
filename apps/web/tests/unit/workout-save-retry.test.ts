// Saving a workout again after the answer to the first try was lost.

import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { useCreateWorkoutLogs } from '@repo/api-client'

import { asSupabaseClient, createHookWrapper } from './test-utils'

const set = (id: string) => ({ client_mutation_id: id, exercise_name: 'Squat', reps: 5 })

/** `saved` are the sets the database already has. */
function setup(saved: string[]) {
  const insert = vi.fn(async (rows: { client_mutation_id: string }[]) =>
    rows.some((row) => saved.includes(row.client_mutation_id))
      ? { error: { code: '23505', message: 'duplicate key' } }
      : { error: null }
  )
  const stamped = vi.fn(async () => ({ error: null }))
  const update = vi.fn(() => ({ eq: () => ({ is: () => ({ in: stamped }) }) }))
  const select = () => ({
    eq: () => ({
      in: async () => ({ data: saved.map((id) => ({ client_mutation_id: id })), error: null }),
    }),
  })
  const supabaseClient = asSupabaseClient({ from: () => ({ insert, update, select }) })
  const { Wrapper } = createHookWrapper({ supabaseClient })
  const { result } = renderHook(() => useCreateWorkoutLogs(), { wrapper: Wrapper })
  const save = (ids: string[]) =>
    act(() =>
      result.current.mutateAsync({ clientId: 'c-1', sets: ids.map(set), completedAt: 'now' })
    )
  return { insert, update, stamped, save }
}

it('counts as saved when every set is there, and inserts nothing more', async () => {
  const { insert, save } = setup(['a', 'b'])
  await expect(save(['a', 'b'])).resolves.toBe(2)
  expect(insert).toHaveBeenCalledOnce()
})

it('adds only the sets done since, under one finish time', async () => {
  const { insert, update, stamped, save } = setup(['a'])
  await save(['a', 'b'])
  expect(insert).toHaveBeenLastCalledWith([
    expect.objectContaining({ client_mutation_id: 'b', completed_at: 'now' }),
  ])
  expect(update).toHaveBeenCalledWith({ completed_at: 'now' })
  expect(stamped).toHaveBeenCalledWith('client_mutation_id', ['a'])
  expect(stamped.mock.invocationCallOrder[0]).toBeGreaterThan(
    insert.mock.invocationCallOrder[1] ?? Infinity
  )
})
