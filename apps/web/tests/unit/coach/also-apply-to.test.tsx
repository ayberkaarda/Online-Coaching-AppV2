// Who a plan is copied to. A search must never select somebody who is not on screen.

import { useState } from 'react'
import { expect, it } from 'vitest'

import type { Profile } from '@repo/types'

import { AlsoApplyTo } from '@/components/client-page/AlsoApplyTo'

import { renderWithProviders, screen, userEvent } from '../test-utils'

const NAMES = ['Ada', 'Bora', 'Cem', 'Derya', 'Ece', 'Fuat', 'Gaye', 'Hale']
const others = NAMES.map((name) => ({ id: name, full_name: name }) as Profile)

function Harness() {
  const [ids, setIds] = useState<string[]>([])
  return (
    <>
      <AlsoApplyTo others={others} selectedIds={ids} onChange={setIds} what="programı" />
      <output>{ids.join()}</output>
    </>
  )
}

it('selects and releases only the clients that match the search', async () => {
  renderWithProviders(<Harness />)
  await userEvent.click(screen.getByText('Başka danışanlara da uygula'))
  await userEvent.click(screen.getByLabelText('Hale'))
  const search = screen.getByLabelText('Uygulanacak danışanlarda ara')
  await userEvent.type(search, 'bora')
  await userEvent.click(screen.getByRole('button', { name: 'Bulunanları seç' }))
  expect(screen.getByRole('status')).toHaveTextContent('Hale,Bora')
  expect(screen.getByText('Seçilenler: Bora, Hale')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Bulunanları bırak' }))
  expect(screen.getByRole('status')).toHaveTextContent('Hale')
  await userEvent.clear(search)
  await userEvent.click(screen.getByRole('button', { name: 'Hepsini seç' }))
  expect(screen.getByRole('status')).toHaveTextContent('Ada,Bora,Cem,Derya,Ece,Fuat,Gaye,Hale')
})
