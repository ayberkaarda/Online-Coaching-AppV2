'use client'

// One client at a time: the list beside it, the sections, and the conversation on wide
// screens. Client, tab and section live in the URL.

import Link from 'next/link'
import type { JSX } from 'react'
import { useEffect } from 'react'

import { useCoachQueue, useNotifications, useProfiles, useSession } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { ClientHeader } from '@/components/client-page/ClientHeader'
import { ClientList } from '@/components/client-page/ClientList'
import { ClientTabList } from '@/components/client-page/ClientTabList'
import { CoachNutritionTab } from '@/components/client-page/CoachNutritionTab'
import { CoachTrainingTab } from '@/components/client-page/CoachTrainingTab'
import { OverviewTab } from '@/components/client-page/OverviewTab'
import AnnouncementsTab from '@/components/tabs/AnnouncementsTab'
import DailyLogTab from '@/components/tabs/DailyLogTab'
import FormCheckTab from '@/components/tabs/FormCheckTab'
import MessagesTab from '@/components/tabs/MessagesTab'
import StatsTab from '@/components/tabs/StatsTab'
import { Skeleton, buttonOutline } from '@/components/ui'
import { recordTabView } from '@/lib/activity/emit'
import { parseTab, visibleTabs, type ClientTab } from '@/lib/coach/client-tabs'
import { buildClientRows } from '@/lib/coach/clients'
import { confirmLeave } from '@/lib/unsaved'
import { useUrlParams } from '@/lib/url-params'
import { useImageExport } from '@/lib/use-image-export'
import { useMediaQuery } from '@/lib/use-media-query'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'

export function ClientsScreen(): JSX.Element {
  const [params, setParams] = useUrlParams()
  const { data: session } = useSession()
  const coachId = session?.user.id
  const profilesQuery = useProfiles()
  const { data: queue } = useCoachQueue()
  // One chat at a time: the column and the tab would open the same live channel twice.
  const hasChatColumn = useMediaQuery('(min-width: 1400px)')

  const rows = buildClientRows(profilesQuery.data ?? [], queue ?? [])
  const clientId = params.get('client')
  const selected = rows.find((row) => row.profile.id === clientId)?.profile
  const tab = parseTab(params.get('tab'), hasChatColumn)

  function selectClient(id: string): void {
    if (id === clientId || !confirmLeave()) return
    setParams({ client: id, section: null })
  }

  function openTab(next: ClientTab, section: string | null = null): void {
    if (next !== tab && !confirmLeave()) return
    setParams({ tab: next === 'overview' ? null : next, section })
  }

  return (
    <main id="main-content" className="md:flex md:h-dvh">
      <div
        className={cn(
          'flex min-h-0 flex-col md:w-60 md:shrink-0 md:border-r md:border-border',
          clientId && 'max-md:hidden'
        )}
      >
        <ClientList
          rows={rows}
          selectedId={selected?.id ?? null}
          onSelect={selectClient}
          query={profilesQuery}
        />
      </div>

      {selected ? (
        <>
          <div className="min-w-0 flex-1 md:overflow-y-auto" key={selected.id}>
            <ClientDetail
              profile={selected}
              coachId={coachId}
              others={rows
                .map((row) => row.profile)
                .filter((profile) => profile.is_active && profile.id !== selected.id)}
              tab={tab}
              hasChatColumn={hasChatColumn}
              section={params.get('section')}
              onOpenTab={openTab}
              onSectionChange={(section) => setParams({ section }, 'replace')}
              onBack={() => {
                if (confirmLeave()) setParams({ client: null, tab: null, section: null })
              }}
            />
          </div>
          {hasChatColumn ? (
            <aside
              aria-label="Sohbet"
              className="flex w-80 shrink-0 flex-col border-l border-border"
            >
              <MessagesTab
                key={selected.id}
                targetId={selected.id}
                currentUserId={coachId}
                userRole="coach"
                selectedClientIds={[selected.id]}
                layout="fill"
              />
            </aside>
          ) : null}
        </>
      ) : clientId ? (
        <div className="flex-1 p-6 md:p-10">
          {profilesQuery.isLoading ? (
            <div className="space-y-4" aria-hidden="true">
              <Skeleton className="h-9 w-56" />
              <Skeleton className="h-11 w-full max-w-2xl" />
              <Skeleton className="h-72 w-full max-w-2xl" />
            </div>
          ) : profilesQuery.isSuccess ? (
            <div className="space-y-4">
              <p className="text-20 font-bold text-fg">Bu danışan bulunamadı.</p>
              <button
                type="button"
                onClick={() => setParams({ client: null, tab: null, section: null }, 'replace')}
                className={buttonOutline}
              >
                Danışan listesine dön
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="flex-1 p-10 text-20 text-fg-muted max-md:hidden">
          Soldaki listeden bir danışan seç.
        </p>
      )}
    </main>
  )
}

interface ClientDetailProps {
  profile: Profile
  coachId: string | undefined
  others: readonly Profile[]
  tab: ClientTab
  hasChatColumn: boolean
  section: string | null
  onOpenTab: (tab: ClientTab, section?: string | null) => void
  onSectionChange: (section: string | null) => void
  onBack: () => void
}

function ClientDetail({
  profile,
  coachId,
  others,
  tab,
  hasChatColumn,
  section,
  onOpenTab,
  onSectionChange,
  onBack,
}: ClientDetailProps): JSX.Element {
  const now = useNow()
  const { data: queue } = useCoachQueue()
  const { data: announcements } = useNotifications(profile.id, { sinceDays: 30 })
  const { ref: panelRef, download } = useImageExport<HTMLDivElement>(tab)

  useEffect(() => {
    recordTabView(tab)
  }, [tab])

  const tabProps = {
    targetId: profile.id,
    currentUserId: coachId,
    userRole: 'coach' as const,
    selectedClientIds: [profile.id],
  }

  return (
    <div className="mx-auto max-w-5xl px-5 pt-5 pb-10 md:px-8">
      <ClientHeader profile={profile} now={now} onBack={onBack} />
      <div className="mt-5">
        <ClientTabList tabs={visibleTabs(hasChatColumn)} value={tab} onChange={onOpenTab} />
      </div>
      <div
        ref={panelRef}
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        className="@container pt-6"
      >
        {tab === 'overview' ? (
          <OverviewTab
            clientId={profile.id}
            now={now}
            waiting={(queue ?? []).filter((item) => item.clientId === profile.id)}
            onOpenTab={onOpenTab}
          />
        ) : null}
        {tab === 'workout' ? (
          <CoachTrainingTab
            clientId={profile.id}
            section={section}
            onSectionChange={onSectionChange}
            others={others}
            onDownloadImage={download}
          />
        ) : null}
        {tab === 'nutrition' ? (
          <CoachNutritionTab clientId={profile.id} others={others} onDownloadImage={download} />
        ) : null}
        {tab === 'stats' ? <StatsTab {...tabProps} /> : null}
        {tab === 'formCheck' ? <FormCheckTab {...tabProps} /> : null}
        {tab === 'daily' ? <DailyLogTab {...tabProps} /> : null}
        {tab === 'announcements' ? (
          <div className="space-y-5">
            <Link href={`/announcements?to=${profile.id}`} className={buttonOutline}>
              Bu danışana duyuru yaz
            </Link>
            <AnnouncementsTab
              announcements={announcements ?? []}
              userRole="coach"
              selectedClientIds={[profile.id]}
            />
          </div>
        ) : null}
        {tab === 'messages' ? <MessagesTab {...tabProps} /> : null}
      </div>
    </div>
  )
}
