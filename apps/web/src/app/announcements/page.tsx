import type { Metadata } from 'next'
import type { JSX } from 'react'

import { AnnouncementsScreen } from '@/components/announcements/AnnouncementsScreen'
import { CoachPage } from '@/components/coach/CoachPage'

export const metadata: Metadata = { title: 'Duyurular' }

export default function AnnouncementsPage(): JSX.Element {
  return (
    <CoachPage>
      <AnnouncementsScreen />
    </CoachPage>
  )
}
