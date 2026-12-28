import type { Metadata } from 'next'
import type { JSX } from 'react'

import { ClientsScreen } from '@/components/client-page/ClientsScreen'
import { CoachPage } from '@/components/coach/CoachPage'

export const metadata: Metadata = { title: 'Danışanlar' }

export default function ClientsPage(): JSX.Element {
  return (
    <CoachPage>
      <ClientsScreen />
    </CoachPage>
  )
}
