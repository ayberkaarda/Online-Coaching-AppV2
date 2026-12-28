'use client'

// The client's home. The open section lives in the URL; a running workout lives here, above the
// sections, so the client can answer a message between two sets without losing it.

import type { JSX } from 'react'
import { useEffect } from 'react'

import { useSession } from '@repo/api-client'
import { dayNameOf } from '@repo/domain'
import type { WorkoutPlan } from '@repo/types'

import { ClientDaily } from '@/components/client/daily/ClientDaily'
import { ClientNews } from '@/components/client/news/ClientNews'
import { ClientNutrition } from '@/components/client/nutrition/ClientNutrition'
import { ClientProgress } from '@/components/client/progress/ClientProgress'
import { TodayScreen } from '@/components/client/today/TodayScreen'
import { ClientTraining } from '@/components/client/training/ClientTraining'
import { PassiveClientScreen } from '@/components/PassiveClientScreen'
import MessagesTab from '@/components/tabs/MessagesTab'
import { PageLoader } from '@/components/ui'
import { useLiveWorkout } from '@/components/workout/use-live-workout'
import { recordTabView } from '@/lib/activity/emit'
import { useClientAccount } from '@/lib/client/access'
import { LIVE_WORKOUT, parseSection } from '@/lib/client/sections'
import { confirmLeave } from '@/lib/unsaved'
import { useUrlParams } from '@/lib/url-params'
import { useNow } from '@/lib/use-now'

export function ClientHome(): JSX.Element {
  const { data: session } = useSession()
  const account = useClientAccount()
  const userId = session?.user.id

  // Coaching has ended: only the way out and the right to delete the account are left. The
  // database enforces it; this picks the screen.
  if (account === 'passive') return <PassiveClientScreen />
  if (account === 'loading' || !userId) return <PageLoader />
  return <ActiveClientHome userId={userId} />
}

function ActiveClientHome({ userId }: { userId: string }): JSX.Element {
  const [params, setParams] = useUrlParams()
  const now = useNow()
  const live = useLiveWorkout({ clientId: userId, currentUserId: userId, today: dayNameOf(now) })

  const open = parseSection(params.get('tab'))
  const section = params.get('section')

  // Form checks keep the name the activity log has always used for them.
  const viewName = open === 'stats' && section === 'forms' ? 'formCheck' : open
  useEffect(() => {
    recordTabView(viewName)
  }, [viewName])

  function handleSectionChange(next: string | null): void {
    if (confirmLeave(LIVE_WORKOUT)) setParams({ section: next }, 'replace')
  }

  function handleStart(draft?: WorkoutPlan): void {
    live.start(draft)
    window.scrollTo(0, 0)
  }

  if (open === 'messages') {
    return (
      <main
        id="main-content"
        className="h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] md:h-dvh"
      >
        <div className="mx-auto h-full max-w-4xl md:border-x md:border-border">
          <MessagesTab targetId={userId} currentUserId={userId} userRole="client" layout="fill" />
        </div>
      </main>
    )
  }

  const sectionProps = {
    clientId: userId,
    now,
    section,
    onSectionChange: handleSectionChange,
  }

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-bottom))] max-w-6xl flex-col px-5 pt-6 pb-6 md:min-h-dvh md:px-8 md:pt-8 md:pb-10"
    >
      {live.screen && (open === 'today' || open === 'workout') ? (
        live.screen
      ) : open === 'today' ? (
        <TodayScreen userId={userId} onStartWorkout={() => handleStart()} />
      ) : open === 'workout' ? (
        <ClientTraining {...sectionProps} onStartWorkout={handleStart} />
      ) : open === 'nutrition' ? (
        <ClientNutrition {...sectionProps} />
      ) : open === 'stats' ? (
        <ClientProgress {...sectionProps} />
      ) : open === 'daily' ? (
        <ClientDaily clientId={userId} now={now} />
      ) : (
        <ClientNews clientId={userId} now={now} />
      )}
    </main>
  )
}
