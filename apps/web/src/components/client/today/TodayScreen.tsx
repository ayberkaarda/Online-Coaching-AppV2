'use client'

// "Bugün": what is due today, in the order the client will do it. The rules are the same ones
// the phone app uses.

import {
  Bed,
  Bell,
  Camera,
  ChartLine,
  ClipboardList,
  Dumbbell,
  MessageCircle,
  User,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'

import { useNotifications } from '@repo/api-client'
import { longDate, todayTitle, type TodayTaskId } from '@repo/domain'

import { SectionLink } from '@/components/client/SectionLink'
import { TaskRow } from '@/components/client/today/TaskRow'
import { WeekStrip } from '@/components/client/today/WeekStrip'
import { WorkoutBlock } from '@/components/client/today/WorkoutBlock'
import { Skeleton, SkeletonText, buttonOutline } from '@/components/ui'
import { sectionHref } from '@/lib/client/sections'
import { useToday } from '@/lib/client/use-today'
import { useNow } from '@/lib/use-now'

const TASKS: Record<TodayTaskId, { icon: LucideIcon; href: string }> = {
  meal: { icon: Utensils, href: sectionHref('nutrition') },
  message: { icon: MessageCircle, href: sectionHref('messages') },
  form: { icon: Camera, href: sectionHref('stats', 'forms') },
  weight: { icon: ChartLine, href: sectionHref('stats') },
}

export interface TodayScreenProps {
  userId: string | undefined
  onStartWorkout: () => void
}

export function TodayScreen({ userId, onStartWorkout }: TodayScreenProps): JSX.Element {
  const now = useNow()
  const today = useToday(userId, now)

  const { exercises, finishedSets, notes, hasPlan } = today
  const showBlock = exercises.length > 0 && finishedSets === null
  // "Nothing to do" is only true when everything was loaded.
  const isTitleKnown = !today.isLoading && !(today.isPartial && today.openCount === 0)
  const hasAnything = today.tasks.length > 0 || finishedSets !== null
  // An incomplete week would show days as empty that are not.
  const showWeek = !today.isLoading && !today.isPartial

  return (
    <div className="flex min-h-full flex-col gap-6 md:gap-8">
      <header className="flex items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <p className="text-base text-fg-muted">{longDate(now)}</p>
          <h1 className="text-31 font-extrabold text-fg">
            {isTitleKnown ? todayTitle(today.openCount, hasAnything) : 'Bugün'}
          </h1>
        </div>
        <PhoneShortcuts userId={userId} />
        {showWeek ? (
          <div className="max-md:hidden">
            <WeekStrip week={today.week} streak={today.streak} />
          </div>
        ) : null}
      </header>

      {today.isLoading ? (
        <TodaySkeleton />
      ) : (
        <>
          <div
            className={
              showBlock
                ? 'grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-start lg:gap-10'
                : 'max-w-2xl'
            }
          >
            {showBlock ? <WorkoutBlock exercises={exercises} onStart={onStartWorkout} /> : null}
            <ul aria-label="Bugünün işleri" className="-mx-3">
              {!showBlock && finishedSets === null && hasPlan !== null ? (
                <TaskRow
                  icon={Bed}
                  title={hasPlan ? 'Bugün antrenman yok' : 'Aktif planın yok'}
                  detail={
                    notes.length > 0
                      ? notes.join('\n')
                      : hasPlan
                        ? 'Programın Antrenman bölümünde'
                        : 'Koçun plan atayınca burada görünür'
                  }
                  href={sectionHref('workout')}
                />
              ) : null}
              {today.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  icon={TASKS[task.id].icon}
                  title={task.title}
                  detail={task.detail}
                  href={TASKS[task.id].href}
                  isDone={task.done}
                  progress={task.progress}
                />
              ))}
              {finishedSets !== null ? (
                <TaskRow
                  icon={Dumbbell}
                  isDone
                  title={
                    finishedSets > 0 ? `Antrenman bitti, ${finishedSets} set` : 'Antrenman bitti'
                  }
                />
              ) : null}
            </ul>
          </div>

          {today.isPartial ? (
            <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="text-base text-fg">Bazı bilgiler yüklenemedi.</p>
              <button type="button" onClick={today.retry} className={buttonOutline}>
                Yeniden dene
              </button>
            </div>
          ) : null}

          <div className="mt-auto space-y-4 md:hidden">
            {showWeek ? <WeekStrip week={today.week} streak={today.streak} /> : null}
            {/* The phone bar has five places; the daily report is one tap from here. */}
            <SectionLink href={sectionHref('daily')} className={`${buttonOutline} w-full`}>
              <ClipboardList aria-hidden="true" className="h-5 w-5 shrink-0" />
              Günlük rapor gir
            </SectionLink>
          </div>
        </>
      )}
    </div>
  )
}

/** Notifications and the account, which have no place in the phone bar. */
function PhoneShortcuts({ userId }: { userId: string | undefined }): JSX.Element {
  const { data } = useNotifications(userId, { unreadOnly: true })
  const unread = data?.length ?? 0
  const button =
    'relative flex h-11 w-11 items-center justify-center rounded-control text-fg active:bg-surface-sunken'
  return (
    <div className="-mr-2.5 flex md:hidden">
      <SectionLink
        href={sectionHref('announcements')}
        label={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
        className={button}
      >
        <Bell aria-hidden="true" className="h-6 w-6" />
        {unread > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-0.5 left-5.5 min-w-5 rounded-pill bg-brand px-1 text-center font-mono text-xs leading-5 text-brand-fg"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </SectionLink>
      <Link href="/profile" aria-label="Hesap" className={button}>
        <User aria-hidden="true" className="h-6 w-6" />
      </Link>
    </div>
  )
}

function TodaySkeleton(): JSX.Element {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-10">
      <span className="sr-only">Bugünün işleri yükleniyor</span>
      <Skeleton className="-mx-5 h-71 rounded-none md:mx-0 md:h-84 md:rounded-panel" />
      <SkeletonText lines={6} className="pt-3" />
    </div>
  )
}
