// Editors that start from the saved value. The hooks are the real ones: what matters is what
// an editor holds before, while and after the server has answered.

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { queryKeys } from '@repo/api-client/query/keys'
import type { NutritionTargets } from '@repo/api-client'
import type { QueryClient } from '@tanstack/react-query'

import { CoachTargetEditor } from '@/components/nutrition/CoachTargetEditor'
import { useDietDraft } from '@/components/nutrition/use-diet-draft'
import { usePlanDraft } from '@/components/workout/use-plan-draft'
import { clearDrafts, hasDrafts, releaseSource } from '@/lib/drafts'
import { emptyNutritionPlan } from '@/lib/nutrition-plan'
import { emptyWorkoutPlan } from '@/lib/workout-plan'

import {
  asSupabaseClient,
  createHookWrapper,
  createTestQueryClient,
  renderWithProviders,
  screen,
  userEvent,
  waitFor,
} from '../test-utils'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

const SAVED = { ...emptyWorkoutPlan(), Pazartesi: 'Squat - 4x8' }

/** A server whose answers are given by hand. */
function setup() {
  const answers: ((result: { data: unknown; error: unknown }) => void)[] = []
  const inserted: unknown[] = []
  const builder: Record<string, unknown> = {}
  for (const method of ['select', 'eq', 'order', 'limit', 'is', 'range']) {
    builder[method] = () => builder
  }
  const answer = () => new Promise((resolve) => answers.push(resolve))
  builder.maybeSingle = answer
  builder.then = (resolve: (value: unknown) => void) => void answer().then(resolve)
  const supabaseClient = asSupabaseClient({
    from: () => builder,
    rpc: async (...args: unknown[]) => {
      inserted.push(args)
      return { data: null, error: null }
    },
  })
  const queryClient = createTestQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity, staleTime: 0 } })
  return { answers, inserted, supabaseClient, queryClient }
}
const settle = (): Promise<void> =>
  act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))))

const cachePlan = (queryClient: QueryClient, clientId: string, plan: unknown): unknown =>
  queryClient.setQueryData(queryKeys.workoutPlan(clientId), plan)

beforeEach(() => {
  clearDrafts()
})

describe('week plan', () => {
  it('starts from the cached plan when the editor opens again', () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    cachePlan(queryClient, 'c1', SAVED)
    const { result } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    expect(result.current).toMatchObject({ plan: SAVED, isReady: true, isDirty: false })
  })

  it('is not ready, and takes no edits, until the plan of this client is known', async () => {
    const server = setup()
    const { Wrapper, queryClient } = createHookWrapper(server)
    cachePlan(queryClient, 'c1', SAVED)
    const { result, rerender } = renderHook(({ id }) => usePlanDraft(id), {
      wrapper: Wrapper,
      initialProps: { id: 'c1' },
    })
    rerender({ id: 'c2' })
    expect(result.current.isReady).toBe(false)

    const run = vi.fn()
    act(() => result.current.setDay('Salı', 'Row - 3x10'))
    expect(await result.current.save(run)).toBe(false)
    expect(run).not.toHaveBeenCalled()
    expect(hasDrafts()).toBe(false)
  })

  it('stays closed for saving when the plan cannot be read', async () => {
    const server = setup()
    const { Wrapper } = createHookWrapper(server)
    const { result } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    server.answers[0]?.({ data: null, error: { message: 'offline', code: '' } })
    await waitFor(() => expect(result.current.query.isError).toBe(true))
    expect(result.current.isReady).toBe(false)
  })

  it('follows a newer plan from the server but keeps the edited day', async () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    cachePlan(queryClient, 'c1', SAVED)
    const { result } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    act(() => result.current.setDay('Salı', 'Row - 3x10'))
    act(() => void cachePlan(queryClient, 'c1', { ...SAVED, Cuma: 'Deadlift - 3x5' }))
    await waitFor(() =>
      expect(result.current.plan).toEqual({
        ...SAVED,
        Salı: 'Row - 3x10',
        Cuma: 'Deadlift - 3x5',
      })
    )
    expect(result.current.isDirty).toBe(true)
  })

  it('keeps the edits of each client while other screens are open', () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    cachePlan(queryClient, 'c1', SAVED)
    cachePlan(queryClient, 'c2', emptyWorkoutPlan())
    const open = (id: string) =>
      renderHook(() => usePlanDraft(id, { keep: true }), { wrapper: Wrapper })
    const first = open('c1')
    act(() => first.result.current.addExercise('Pazartesi', 'Row'))
    first.unmount()

    expect(open('c2').result.current).toMatchObject({ plan: emptyWorkoutPlan(), isDirty: false })
    const again = open('c1')
    expect(again.result.current.plan.Pazartesi).toBe('Squat - 4x8\nRow - 3x10')
    act(() => again.result.current.discard())
    expect(again.result.current).toMatchObject({ plan: SAVED, isDirty: false })
    expect(hasDrafts()).toBe(false)
  })

  it('drops the edits with the editor when they are not meant to stay', () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    cachePlan(queryClient, 'c1', SAVED)
    const { result, unmount } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    act(() => result.current.setDay('Salı', 'Row - 3x10'))
    expect(hasDrafts()).toBe(true)
    unmount()
    expect(hasDrafts()).toBe(false)
  })

  /** Presses save and lets the server say what the plan is now. */
  async function saveWhile(serverPlan: Record<string, string>, run: () => Promise<unknown>) {
    const server = setup()
    const { Wrapper, queryClient } = createHookWrapper(server)
    cachePlan(queryClient, 'c1', SAVED)
    const { result } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    await settle()
    act(() => result.current.setDay('Salı', 'Row - 3x10'))
    const saving = result.current.save(run)
    await settle()
    const rows = Object.entries(serverPlan).map(([day, raw_line]) => ({
      day,
      raw_line,
      position: 0,
    }))
    server.answers.at(-1)?.({ data: { id: 'p', workout_plan_exercises: rows }, error: null })
    const isSaved = await act(() => saving)
    return { result, isSaved }
  }

  it('does not write over a plan that somebody else saved in the meantime', async () => {
    const run = vi.fn()
    const { result, isSaved } = await saveWhile({ Pazartesi: 'Squat - 3x5' }, run)
    expect(isSaved).toBe(false)
    expect(run).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(result.current.plan).toEqual({
        ...SAVED,
        Pazartesi: 'Squat - 3x5',
        Salı: 'Row - 3x10',
      })
    )
  })

  it('keeps what was typed while the save was running', async () => {
    const server = setup()
    const { Wrapper, queryClient } = createHookWrapper(server)
    cachePlan(queryClient, 'c1', SAVED)
    const { result } = renderHook(() => usePlanDraft('c1'), { wrapper: Wrapper })
    await settle()
    const reply = async (day: string, raw_line: string) => {
      const rows = [{ day: 'Pazartesi', raw_line: 'Squat - 4x8', position: 0 }]
      if (day) rows.push({ day, raw_line, position: 0 })
      server.answers.at(-1)?.({ data: { id: 'p', workout_plan_exercises: rows }, error: null })
      await settle()
    }
    act(() => result.current.setDay('Salı', 'Row - 3x10'))
    const run = vi.fn().mockResolvedValue(undefined)
    const saving = result.current.save(run)
    await settle()
    act(() => result.current.setDay('Cuma', 'Deadlift - 3x5'))
    await reply('', '')
    await reply('Salı', 'Row - 3x10')
    expect(await act(() => saving)).toBe(true)
    expect(run).toHaveBeenCalledWith({ ...SAVED, Salı: 'Row - 3x10' })
    expect(result.current.plan.Cuma).toBe('Deadlift - 3x5')
    expect(result.current.isDirty).toBe(true)
  })

  it('a failed save keeps the edits', async () => {
    const run = vi.fn().mockRejectedValue(new Error('offline'))
    const { result, isSaved } = await saveWhile({ Pazartesi: 'Squat - 4x8' }, run)
    expect(isSaved).toBe(false)
    expect(run).toHaveBeenCalledWith({ ...SAVED, Salı: 'Row - 3x10' })
    expect(result.current.isDirty).toBe(true)
  })
})

describe('a program opened for approval', () => {
  const SUBMITTED = { ...emptyWorkoutPlan(), Pazartesi: 'Squat - 5x5', Salı: 'Row - 3x10' }
  const open = () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    cachePlan(queryClient, 'c1', SAVED)
    const view = renderHook(() => usePlanDraft('c1', { keep: true }), { wrapper: Wrapper })
    act(() => view.result.current.open(SUBMITTED, 'a1'))
    return { ...view, queryClient }
  }

  it('is no unsaved work by itself and leaves nothing behind once it was handled', async () => {
    const { result, queryClient } = open()
    expect(result.current).toMatchObject({ plan: SUBMITTED, source: 'a1', isEdited: false })
    expect(hasDrafts()).toBe(false)

    act(() => releaseSource('a1'))
    // Approved elsewhere, and a weight went up since.
    act(() => void cachePlan(queryClient, 'c1', { ...SUBMITTED, Pazartesi: 'Squat - 5x5 @ 60' }))
    await waitFor(() => expect(result.current.plan.Pazartesi).toBe('Squat - 5x5 @ 60'))
    expect(result.current).toMatchObject({ source: null, isDirty: false })
  })

  it('keeps only the days the coach changed', () => {
    const { result } = open()
    act(() => result.current.setDay('Cuma', 'Deadlift - 3x5'))
    expect(hasDrafts()).toBe(true)
    act(() => releaseSource('a1'))
    expect(result.current.plan).toEqual({ ...SAVED, Cuma: 'Deadlift - 3x5' })
    expect(result.current.isDirty).toBe(true)
  })
})

it('an edit without a real difference is not unsaved work', () => {
  const { Wrapper, queryClient } = createHookWrapper(setup())
  cachePlan(queryClient, 'c1', SAVED)
  const { result } = renderHook(() => usePlanDraft('c1', { keep: true }), { wrapper: Wrapper })
  act(() => result.current.setDay('Pazartesi', 'Squat - 4x8\n'))
  expect(result.current.plan.Pazartesi).toBe('Squat - 4x8\n')
  expect(hasDrafts()).toBe(false)
  act(() => result.current.replace({ ...SAVED, Salı: 'Row - 3x10' }))
  act(() => void cachePlan(queryClient, 'c1', { ...SAVED, Salı: 'Row - 3x10' }))
  return waitFor(() => expect(hasDrafts()).toBe(false))
})

describe('meals', () => {
  it('start from the cached plan and are closed without one', async () => {
    const { Wrapper, queryClient } = createHookWrapper(setup())
    const saved = { ...emptyNutritionPlan(), Pazartesi: { items: 'Yulaf:80', total: 300 } }
    queryClient.setQueryData(queryKeys.nutritionPlan('c1'), saved)
    const cached = renderHook(() => useDietDraft('c1'), { wrapper: Wrapper })
    expect(cached.result.current).toMatchObject({ plan: saved, isReady: true, isDirty: false })

    const unknown = renderHook(() => useDietDraft('c2'), { wrapper: Wrapper })
    expect(unknown.result.current.isReady).toBe(false)
    const run = vi.fn()
    expect(await unknown.result.current.save(run)).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })
})

describe('daily target', () => {
  const targets: NutritionTargets = { kcal: 2200, protein_g: 160, carb_g: null, fat_g: 70 }

  it('shows the cached target at once and keeps an edit across a remount', async () => {
    const server = setup()
    server.queryClient.setQueryData(queryKeys.nutritionTargets('c1'), targets)
    const first = renderWithProviders(<CoachTargetEditor clientId="c1" />, server)
    const kcal = screen.getByLabelText(/kalori/i)
    expect(kcal).toHaveValue(2200)
    await userEvent.clear(kcal)
    await userEvent.type(kcal, '2400')
    first.unmount()

    renderWithProviders(<CoachTargetEditor clientId="c1" />, server)
    expect(screen.getByLabelText(/kalori/i)).toHaveValue(2400)
    expect(screen.getByText('Kaydedilmemiş değişiklik var.')).toBeInTheDocument()
  })

  it('cannot be saved before it was read, and offers another try when reading fails', async () => {
    const server = setup()
    renderWithProviders(<CoachTargetEditor clientId="c1" />, server)
    expect(screen.getByRole('button', { name: 'Hedefi kaydet' })).toBeDisabled()
    server.answers[0]?.({ data: null, error: { message: 'offline', code: '' } })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hedefi kaydet' })).toBeDisabled()
    expect(server.inserted).toEqual([])
    await settle()
  })
})
