// Approving on the client page: what the coach sees in the table is what gets published.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  useApproveProgram,
  usePendingApprovals,
  useProgressionSuggestions,
  useSaveWorkoutPlan,
  useWorkoutPlan,
} from '@repo/api-client'

import { CoachTrainingTab } from '@/components/client-page/CoachTrainingTab'
import { openQueueSession, resetQueueSession, scheduleAnswer } from '@/lib/coach/queue-session'
import { clearDrafts } from '@/lib/drafts'
import { emptyWorkoutPlan } from '@/lib/workout-plan'

import { fireEvent, renderWithProviders, screen, userEvent, waitFor } from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useApproveProgram: vi.fn(),
  usePendingApprovals: vi.fn(),
  useProgressionSuggestions: vi.fn(),
  useSaveWorkoutPlan: vi.fn(),
  useWorkoutPlan: vi.fn(),
}))
vi.mock('@/components/workout/ExerciseLibrary', () => ({ ExerciseLibrary: () => null }))
vi.mock('@/components/workout/ProgramGeneratorForm', () => ({ ProgramGeneratorForm: () => null }))

type AnyHook = (...args: never[]) => unknown
const stub = (hook: AnyHook, value: unknown): void => {
  vi.mocked(hook).mockReturnValue(value)
}
const loaded = (data: unknown): object => ({
  data,
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn().mockResolvedValue({ isError: false }),
})

const SAVED = { ...emptyWorkoutPlan(), Pazartesi: 'Eski - 3x10' }
const SUBMITTED = { ...emptyWorkoutPlan(), Pazartesi: 'Squat - 4x8', Salı: 'Row - 3x10' }
const approve = { mutateAsync: vi.fn(), isPending: false }

beforeEach(() => {
  sessionStorage.clear()
  resetQueueSession()
  clearDrafts()
  approve.mutateAsync.mockReset().mockResolvedValue(undefined)
  stub(useApproveProgram, approve)
  stub(useSaveWorkoutPlan, { mutateAsync: vi.fn(), isPending: false })
  stub(useProgressionSuggestions, { suggestions: [] })
  stub(useWorkoutPlan, loaded(SAVED))
  stub(
    usePendingApprovals,
    loaded([{ id: 'a1', workout_data: SUBMITTED, created_at: '2026-12-20T10:00:00Z' }])
  )
})

const open = (): ReturnType<typeof renderWithProviders> =>
  renderWithProviders(
    <CoachTrainingTab
      clientId="c1"
      section={null}
      onSectionChange={vi.fn()}
      others={[]}
      onDownloadImage={vi.fn()}
    />
  )
const approveButton = (): HTMLElement | null =>
  screen.queryByRole('button', { name: 'Onayla ve programa işle' })
const showDraft = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Taslağı görüntüle' }))
const fieldWith = (text: string): Promise<HTMLElement> => screen.findByDisplayValue(text)

describe('approving on the client page', () => {
  it('publishes the submitted program with the changes the coach made', async () => {
    open()
    expect(approveButton()).toBeNull()

    await showDraft()
    fireEvent.change(await fieldWith('Squat - 4x8'), { target: { value: 'Squat - 5x5' } })
    const button = approveButton()
    if (!button) throw new Error('the open draft can be approved')
    await userEvent.click(button)
    await waitFor(() =>
      expect(approve.mutateAsync).toHaveBeenCalledWith({
        approvalId: 'a1',
        clientId: 'c1',
        plan: { ...SUBMITTED, Pazartesi: 'Squat - 5x5' },
      })
    )
  })

  it('asks before the draft replaces unsaved changes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    open()
    fireEvent.change(await fieldWith('Eski - 3x10'), { target: { value: 'Yeni - 3x10' } })
    await showDraft()
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(await fieldWith('Yeni - 3x10')).toBeInTheDocument()
    expect(approveButton()).toBeNull()
    confirm.mockRestore()
  })

  it('offers nothing while the same approval is about to leave from the queue', () => {
    openQueueSession('coach')
    scheduleAnswer({
      id: 'approval:a1',
      key: 'approval:a1',
      kind: 'approval',
      clientId: 'c1',
      clientName: 'Elif',
      work: { type: 'approval', approvalId: 'a1', plan: SUBMITTED },
    })
    open()
    expect(screen.getByText(/Onayın birazdan gidiyor/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Taslağı görüntüle' })).toBeNull()
    resetQueueSession()
  })

  it('shows the saved week again once the program was handled elsewhere', async () => {
    const view = open()
    await showDraft()
    expect(await fieldWith('Squat - 4x8')).toBeInTheDocument()
    view.unmount()
    stub(usePendingApprovals, loaded([]))
    open()
    expect(await fieldWith('Eski - 3x10')).toBeInTheDocument()
    expect(screen.queryByText(/Kaydedilmemiş/)).toBeNull()
  })
})
