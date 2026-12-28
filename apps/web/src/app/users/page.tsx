import type { Metadata } from 'next'
import type { JSX } from 'react'

import { CoachPage } from '@/components/coach/CoachPage'
import { UsersScreen } from '@/components/users/UsersScreen'

export const metadata: Metadata = { title: 'Kullanıcı yönetimi' }

export default function UsersPage(): JSX.Element {
  return (
    <CoachPage>
      <UsersScreen />
    </CoachPage>
  )
}
