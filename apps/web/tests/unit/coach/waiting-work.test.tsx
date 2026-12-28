import { describe, expect, it, vi } from 'vitest'

import type { CoachQueueItem } from '@repo/api-client'

import { WaitingWork, type WaitingWorkProps } from '@/components/client-page/WaitingWork'

import { renderWithProviders as render, screen, userEvent } from '../test-utils'

const now = new Date('2026-12-28T09:00:00.000Z')
const item = (key: string, kind: CoachQueueItem['kind']): CoachQueueItem =>
  ({
    key,
    kind,
    clientId: 'client-1',
    clientName: 'Elif Şahin',
    refId: `ref-${key}`,
    waitingSince: '2026-12-27T18:00:00.000Z',
    detail: null,
    itemCount: 1,
  }) as CoachQueueItem

const show = (overrides: Partial<WaitingWorkProps> = {}): void => {
  render(
    <WaitingWork
      now={now}
      items={[item('a', 'form'), item('b', 'approval')]}
      isUnknown={false}
      suggestionCount={2}
      isLoadingSuggestions={false}
      onOpenSuggestions={vi.fn()}
      {...overrides}
    />
  )
}

describe('WaitingWork', () => {
  it('shows the first item and opens the others, suggestions included', async () => {
    show()
    expect(screen.getByText('Form check yanıt bekliyor.')).toBeInTheDocument()
    expect(screen.queryByText('Program onay bekliyor.')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '2 iş daha' }))
    expect(screen.getByText('Program onay bekliyor.')).toBeInTheDocument()
    expect(screen.getByText('2 hareket için ağırlık önerisi var.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Daha az' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('has nothing to open when there is one item', () => {
    show({ items: [item('a', 'form')], suggestionCount: 0 })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('does not call a failed queue "no work"', () => {
    show({ items: undefined, isUnknown: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Bekleyen işler okunamadı')
    expect(screen.queryByText(/bekleyen iş yok/)).not.toBeInTheDocument()
  })
})
