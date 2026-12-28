'use client'

// One client's account: open the client page, remind, close or reopen the account, and the
// history the coach needs before deciding.

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { JSX, ReactNode } from 'react'

import { useDailyLogs, useFormChecks, useSendNotification } from '@repo/api-client'
import type { ProfileWithAvatar } from '@repo/api-client/hooks/useProfile'

import { CoachActivitySummary } from '@/components/activity/CoachActivitySummary'
import { MacroTrendChart } from '@/components/charts/MacroTrendChart'
import { FormCompare } from '@/components/client-page/FormCompare'
import { TrendPanel } from '@/components/progress/TrendPanel'
import { SkeletonChart, buttonOutline, buttonPrimary } from '@/components/ui'
import { AccountState } from '@/components/users/AccountState'
import { PasswordReset } from '@/components/users/PasswordReset'
import { nameOf } from '@/lib/coach/clients'

export interface UserDetailProps {
  profile: ProfileWithAvatar
  now: Date
  /** "Son form 12 Aralık, gecikti". */
  checkinText: string
  onBack: () => void
}

export function UserDetail({ profile, now, checkinText, onBack }: UserDetailProps): JSX.Element {
  const formsQuery = useFormChecks(profile.id)
  const reportsQuery = useDailyLogs(profile.id)
  const sendNotification = useSendNotification()
  const forms = formsQuery.data ?? []

  function sendReminder(): void {
    sendNotification.mutate({
      clientIds: [profile.id],
      title: 'Check-in Zamanı!',
      message:
        'Koçunuz güncel formunuzu bekliyor. Lütfen kilonuzu ve form fotoğraflarınızı sisteme yükleyin.',
    })
  }

  return (
    <div className="max-w-3xl space-y-10 px-5 pt-5 pb-12 md:px-8">
      <header className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 inline-flex min-h-11 items-center gap-2 text-base font-bold text-accent md:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          Kullanıcılar
        </button>
        <div className="flex items-center gap-4">
          {profile.avatarSignedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived address
            <img
              src={profile.avatarSignedUrl}
              alt=""
              className="h-14 w-14 shrink-0 rounded-pill object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <h1 className="text-31 font-extrabold [overflow-wrap:anywhere] text-fg">
              {nameOf(profile)}
            </h1>
            <p className="text-base [overflow-wrap:anywhere] text-fg-muted">{profile.email}</p>
            <p className="text-base text-fg-muted">{checkinText}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/clients?client=${profile.id}`} className={buttonPrimary}>
            Danışan sayfasını aç
          </Link>
          <button
            type="button"
            onClick={sendReminder}
            disabled={sendNotification.isPending}
            className={buttonOutline}
          >
            Form hatırlatması gönder
          </button>
        </div>
      </header>

      <PasswordReset key={`reset-${profile.id}`} profile={profile} />

      <AccountState profile={profile} />

      <Section id="activity-title" title="Etkinlik özeti">
        <CoachActivitySummary clientId={profile.id} />
      </Section>
      <Section id="trend-title" title="Kilo ve ölçüler">
        <TrendPanel clientId={profile.id} />
      </Section>
      <Section id="macros-title" title="Son 14 raporun makroları">
        {reportsQuery.isLoading ? (
          <SkeletonChart />
        ) : reportsQuery.isError ? (
          <p className="text-base text-fg-muted">Raporlar yüklenemedi.</p>
        ) : (
          <MacroTrendChart reports={reportsQuery.data ?? []} />
        )}
      </Section>
      {forms.length > 0 ? (
        <FormCompare forms={forms} clientName={nameOf(profile)} now={now} />
      ) : null}
    </div>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}): JSX.Element {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-20 font-bold text-fg">
        {title}
      </h2>
      {children}
    </section>
  )
}
