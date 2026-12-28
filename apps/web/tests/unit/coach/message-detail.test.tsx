// A reply from the queue: what it marks as read, and that it is written only once.

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import {
  useMarkConversationRead,
  useMessages,
  useSession,
  type CoachQueueItem,
} from '@repo/api-client'
import { useSendMessage } from '@repo/api-client/hooks/useMessages'
import { queryKeys } from '@repo/api-client/query/keys'

import { MessageDetail } from '@/components/queue/MessageDetail'
import {
  getQueueSession,
  openQueueSession,
  resetQueueSession,
  setDraft,
} from '@/lib/coach/queue-session'

import {
  asSupabaseClient,
  createHookWrapper,
  renderWithProviders,
  screen,
  userEvent,
} from '../test-utils'

vi.mock('@repo/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client')>()),
  useMarkConversationRead: vi.fn(),
  useMessages: vi.fn(),
  useSession: vi.fn(),
}))

beforeEach(() => {
  sessionStorage.clear()
  resetQueueSession()
  openQueueSession('coach')
})

it('takes the unread messages that are on screen when the coach presses send', async () => {
  const message = (id: string, isRead: boolean): object => ({
    id,
    sender_id: 'c1',
    receiver_id: 'coach',
    client_id: 'c1',
    message: `metin ${id}`,
    created_at: '2026-12-20T10:00:00Z',
    read_at: isRead ? '2026-12-20T11:00:00Z' : null,
    attachment_path: null,
    is_system: false,
  })
  // The first unread message lies further back than the part that is shown normally.
  const messages = [
    message('old', true),
    message('first', false),
    ...Array.from({ length: 45 }, (_, index) => message(`r${index}`, true)),
    message('last', false),
  ]
  vi.mocked(useSession).mockReturnValue({ data: { user: { id: 'coach' } } } as never)
  vi.mocked(useMarkConversationRead).mockReturnValue({ mutate: vi.fn() } as never)
  let answer: (result: { isSuccess: boolean }) => void = () => undefined
  const refetch = vi.fn(() => new Promise((resolve) => (answer = resolve)))
  vi.mocked(useMessages).mockReturnValue({
    data: messages,
    isLoading: false,
    isError: false,
    error: null,
    refetch,
  } as never)
  const item = {
    key: 'message:last',
    kind: 'message',
    clientId: 'c1',
    clientName: 'Elif Şahin',
    refId: 'last',
    waitingSince: '2026-12-20T10:00:00Z',
    preview: null,
  } as unknown as CoachQueueItem
  setDraft('message:c1', 'Tamam')
  renderWithProviders(
    <MessageDetail item={item} now={new Date()} onDone={vi.fn()} onPostpone={vi.fn()} />
  )

  expect(screen.getByText('metin first')).toBeInTheDocument()
  expect(screen.queryByText('metin old')).toBeNull()
  // The cached conversation is on screen, but it can be older than the queue.
  const button = screen.getByRole('button', { name: /gönder/i })
  expect(refetch).toHaveBeenCalledTimes(1)
  expect(button).toBeDisabled()
  answer({ isSuccess: true })
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
  expect(getQueueSession().answers[0]?.work).toMatchObject({
    type: 'message',
    text: 'Tamam',
    seenIds: ['first', 'last'],
  })
})

it('a message that is sent twice with the same id is written once', async () => {
  const stored = { id: 'm1', sender_id: 'coach', receiver_id: 'c1', message: 'Tamam' }
  const insert = vi.fn(() => ({
    select: () => ({
      single: async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } }),
    }),
  }))
  const found = { eq: () => found, maybeSingle: async () => ({ data: stored, error: null }) }
  const { Wrapper, queryClient } = createHookWrapper({
    supabaseClient: asSupabaseClient({ from: () => ({ insert, select: () => found }) }),
  })
  queryClient.setQueryData(queryKeys.coachId(), 'coach')
  const { result } = renderHook(() => useSendMessage(), { wrapper: Wrapper })
  result.current.mutate({
    id: 'm1',
    senderId: 'coach',
    receiverId: 'c1',
    clientId: 'c1',
    message: 'Tamam',
  })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }))
  expect(result.current.data).toEqual(stored)
})
