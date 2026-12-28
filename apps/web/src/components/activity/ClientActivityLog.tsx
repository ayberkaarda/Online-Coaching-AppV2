'use client'

// Danışanın KENDİ etkinlik kaydı — TAM AYRINTI (saat/dakika dahil).
//
// Faz 4.8 §7c: "Danışan kendi kaydını görür — koç görünümüyle simetrik
// değildir, danışan kendi geçmişine tam erişir." Bu, KVKK m.11 erişim hakkının
// karşılığıdır; koç görünümündeki gün-hassasiyeti sınırı (bkz.
// `CoachActivitySummary.tsx`) BU bileşene UYGULANMAZ — burada saat/dakika
// BİLEREK render edilir.
//
// Bu bileşen SALT OKUR; üç rıza durumunu ayrı ayrı ANLATIR, açma ve kapatma
// `ActivityConsent.tsx`in işidir.

import type { JSX } from 'react'

import {
  activityEventLabel,
  activityPlatformLabel,
  formatDurationLabel,
  sessionDurationSec,
  useActivityConsentState,
  useActivityEvents,
  useActivitySessions,
  type ActivityEvent,
  type ActivitySession,
} from '@repo/api-client'

import { AccountSection } from '@/components/account/AccountSection'
import { Notice, QueryState, Skeleton } from '@/components/ui'
import { formatClock, formatDayMonth } from '@/lib/format'

export interface ClientActivityLogProps {
  userId?: string
}

/** "11 Ocak 08:20"; the exact time is the point of this page. */
const stamp = (iso: string): string => `${formatDayMonth(iso)} ${formatClock(iso)}`

/** "11 Ocak 08:20 - 08:52", with the day repeated only when the session crossed midnight. */
function sessionRange(session: ActivitySession): string {
  const isSameDay =
    new Date(session.started_at).toDateString() === new Date(session.last_seen_at).toDateString()
  const end = isSameDay ? formatClock(session.last_seen_at) : stamp(session.last_seen_at)
  return `${stamp(session.started_at)} - ${end}`
}

function Row({
  title,
  detail,
  duration,
}: {
  title: string
  detail: string
  duration: string | null
}): JSX.Element {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-base font-bold break-words text-fg">{title}</p>
        <p className="text-sm text-fg-muted">{detail}</p>
      </div>
      {duration ? (
        <span className="shrink-0 font-mono text-base whitespace-nowrap text-fg">{duration}</span>
      ) : null}
    </li>
  )
}

/** The stored keys belong to both apps and both roles. An unknown one is shown as it is. */
const TAB_LABELS: Record<string, string> = {
  today: 'Bugün',
  overview: 'Özet',
  workout: 'Antrenman',
  nutrition: 'Beslenme',
  stats: 'İlerleme',
  formCheck: 'Form check',
  daily: 'Günlük',
  announcements: 'Bildirimler',
  messages: 'Sohbet',
}

function eventDetail(event: ActivityEvent): string {
  const when = stamp(event.occurred_at)
  return event.tab ? `${when}, ${TAB_LABELS[event.tab] ?? event.tab}` : when
}

function RowList({
  empty,
  children,
}: {
  empty: string | null
  children: JSX.Element[]
}): JSX.Element {
  if (empty) return <p className="text-base text-fg-muted">{empty}</p>
  return <ul className="divide-y divide-border">{children}</ul>
}

function NoRecord({ children }: { children: string }): JSX.Element {
  return (
    <AccountSection headingId="client-activity-none-heading" title="Kayıtlar">
      <p className="text-base text-fg-muted">{children}</p>
    </AccountSection>
  )
}

export function ClientActivityLog({ userId }: ClientActivityLogProps): JSX.Element {
  const consentQuery = useActivityConsentState(userId)
  const consentState = consentQuery.data
  const dataEnabled = consentState === 'granted'

  const sessionsQuery = useActivitySessions(userId, { enabled: dataEnabled })
  const eventsQuery = useActivityEvents(userId, { enabled: dataEnabled })

  if (consentQuery.isLoading) return <Skeleton className="h-60" />

  if (consentQuery.isError) {
    return <Notice tone="error">Rıza durumu okunamadı. Lütfen sayfayı yenileyin.</Notice>
  }

  // Three states, three texts: "closed" and "not decided yet" are different facts.
  switch (consentState) {
    case 'undecided':
      return (
        <NoRecord>
          Kayıt yok. Karar verene kadar davranış verisi (sekme görüntüleme, oturum açma ve kapama
          gibi) toplanmaz.
        </NoRecord>
      )
    case 'revoked':
      return (
        <NoRecord>
          Kayıt yok. Aktivite kaydını kapattığında geçmiş kayıtların da kalıcı olarak silindi (KVKK
          m.7).
        </NoRecord>
      )
    case 'granted':
      break
    default:
      return <Skeleton className="h-60" />
  }

  const sessions = sessionsQuery.data ?? []
  const events = eventsQuery.data ?? []

  return (
    <QueryState
      isLoading={sessionsQuery.isLoading || eventsQuery.isLoading}
      isError={sessionsQuery.isError || eventsQuery.isError}
      error={sessionsQuery.error ?? eventsQuery.error}
      isEmpty={sessions.length === 0 && events.length === 0}
      emptyMessage="Henüz bir etkinlik kaydınız yok."
      onRetry={() => {
        void sessionsQuery.refetch()
        void eventsQuery.refetch()
      }}
    >
      <>
        <AccountSection headingId="client-activity-sessions-heading" title="Oturumlar">
          <RowList empty={sessions.length === 0 ? 'Kayıtlı oturum yok.' : null}>
            {sessions.map((session) => (
              <Row
                key={session.id}
                title={sessionRange(session)}
                detail={activityPlatformLabel(session.platform)}
                duration={formatDurationLabel(sessionDurationSec(session))}
              />
            ))}
          </RowList>
        </AccountSection>
        <AccountSection headingId="client-activity-events-heading" title="Olaylar">
          <RowList empty={events.length === 0 ? 'Kayıtlı olay yok.' : null}>
            {events.map((event) => (
              <Row
                key={event.id}
                title={activityEventLabel(event.event)}
                detail={eventDetail(event)}
                duration={
                  event.duration_sec === null ? null : formatDurationLabel(event.duration_sec)
                }
              />
            ))}
          </RowList>
        </AccountSection>
      </>
    </QueryState>
  )
}
