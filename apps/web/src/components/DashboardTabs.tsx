'use client'

// The client's sections: streak header, tab list and the open tab. The coach's version of
// this screen is the client page (`components/client-page`).

import {
  Bell,
  Camera,
  ClipboardList,
  Dumbbell,
  Flame,
  MessageCircle,
  Salad,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { JSX, KeyboardEvent } from 'react'
import { toast } from 'sonner'

import { useNotifications, useProfile } from '@repo/api-client'
import { recordTabView } from '@/lib/activity/emit'
import type { UserRole } from '@repo/types'

import AnnouncementsTab from './tabs/AnnouncementsTab'
import DailyLogTab from './tabs/DailyLogTab'
import FormCheckTab from './tabs/FormCheckTab'
import MessagesTab from './tabs/MessagesTab'
import NutritionTab from './tabs/NutritionTab'
import StatsTab from './tabs/StatsTab'
import WorkoutTab from './tabs/WorkoutTab'

export interface DashboardTabsProps {
  currentUserId: string | undefined
  userRole: UserRole | null | undefined
}

const TABS = [
  'announcements',
  'stats',
  'formCheck',
  'daily',
  'nutrition',
  'workout',
  'messages',
] as const

type TabKey = (typeof TABS)[number]

export function DashboardTabs({ currentUserId, userRole }: DashboardTabsProps): JSX.Element {
  const [activeTab, setActiveTab] = useState<TabKey>('formCheck')

  // Faz 4.8 §7c — `tab_view`. `activeTab` URL'de DEĞİL yerel state'te durduğu için
  // etkinlik izleyicisi bunu rotadan türetemez; tek kaynak burasıdır. `recordTabView`
  // ÇALIŞMA ZAMANI BAĞIMLILIĞI OLMAYAN bir kapıdır (bkz. `@/lib/activity/emit`): rıza
  // kapalıyken, izleyici mount olmadan ve testlerde SESSİZ NO-OP'tur. Önceki sekmenin
  // `duration_sec`'i denetleyicide kapatılır, burada süre muhasebesi YAPILMAZ.
  useEffect(() => {
    recordTabView(activeTab)
  }, [activeTab])

  const exportRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({})

  const targetId = currentUserId

  const { data: profile } = useProfile(targetId)
  const currentStreak = profile?.current_streak ?? 0

  const { data: announcementData } = useNotifications(targetId, { sinceDays: 30 })
  const announcements = announcementData ?? []

  const handleDownloadImage = async (): Promise<void> => {
    if (!exportRef.current) return
    try {
      // Dinamik import: 1.4MB'lık paket ilk yüklemede bundle'a girmesin.
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(exportRef.current, { backgroundColor: null, scale: 2 })
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = `kocluk_${activeTab}.png`
      link.click()
    } catch {
      toast.error('Görsel oluşturulamadı. Lütfen tekrar deneyin.')
    }
  }

  const focusTab = (tab: TabKey): void => {
    setActiveTab(tab)
    tabRefs.current[tab]?.focus()
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const index = TABS.indexOf(activeTab)
    if (index < 0) return

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusTab(TABS[(index + 1) % TABS.length] as TabKey)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusTab(TABS[(index - 1 + TABS.length) % TABS.length] as TabKey)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusTab(TABS[0])
    } else if (event.key === 'End') {
      event.preventDefault()
      focusTab(TABS[TABS.length - 1] as TabKey)
    }
  }

  const tabProps = { targetId, currentUserId, userRole, selectedClientIds: [] }
  const onDownloadImage = (): void => void handleDownloadImage()

  return (
    <div className="mt-4 w-full">
      {/* Danışan Başlığı (Streak) */}
      {userRole === 'client' && (
        <div className="mb-6 flex items-center justify-between rounded-card border border-accent/30 bg-accent/10 p-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-accent">
              <Flame aria-hidden="true" className="h-4 w-4 shrink-0" />
              GÜNLÜK SERİ (STREAK)
            </h3>
            <p className="text-xs text-fg-muted">Raporları aksatmadan ilerliyorsun, bozma!</p>
          </div>
          <div className="font-display text-31 font-bold text-accent">{currentStreak} GÜN</div>
        </div>
      )}

      {/* SEKMELER MENÜSÜ */}
      <div
        role="tablist"
        aria-label="Panel sekmeleri"
        onKeyDown={handleTabKeyDown}
        className="hide-scrollbar flex gap-6 overflow-x-auto border-b border-border pb-2 text-sm font-medium"
      >
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab}
            id={`tab-${tab}`}
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            ref={(el) => {
              tabRefs.current[tab] = el
            }}
            onClick={() => setActiveTab(tab)}
            className={`relative flex items-center gap-2 pb-2 whitespace-nowrap transition-all ${
              activeTab === tab ? 'font-bold text-accent' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {tab === 'announcements' && (
              <>
                <Bell aria-hidden="true" className="h-4 w-4 shrink-0" /> Duyurular{' '}
                {announcements.length > 0 && (
                  <span className="rounded-full bg-danger px-2 py-0.5 text-[10px] text-surface">
                    {announcements.length}
                  </span>
                )}
              </>
            )}
            {tab === 'stats' && (
              <>
                <TrendingUp aria-hidden="true" className="h-4 w-4 shrink-0" /> İstatistikler
              </>
            )}
            {tab === 'formCheck' && (
              <>
                <Camera aria-hidden="true" className="h-4 w-4 shrink-0" /> Form Check
              </>
            )}
            {tab === 'daily' && (
              <>
                <ClipboardList aria-hidden="true" className="h-4 w-4 shrink-0" /> Günlük Veriler
              </>
            )}
            {tab === 'nutrition' && (
              <>
                <Salad aria-hidden="true" className="h-4 w-4 shrink-0" /> Beslenme
              </>
            )}
            {tab === 'workout' && (
              <>
                <Dumbbell aria-hidden="true" className="h-4 w-4 shrink-0" /> Antrenman
              </>
            )}
            {tab === 'messages' && (
              <>
                <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" /> Sohbet
              </>
            )}
            {activeTab === tab && (
              <span
                aria-hidden="true"
                // Active tab: a thin stroke, so `accent` rather than `brand`.
                className="absolute bottom-[-9px] left-0 h-[2px] w-full rounded-pill bg-accent"
              />
            )}
          </button>
        ))}
      </div>

      {/* RENDER EDİLEN AKTİF SEKME İÇERİĞİ */}
      <div
        ref={exportRef}
        role="tabpanel"
        id={`panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        tabIndex={0}
        className="mt-4 min-h-[400px] rounded-card border border-border bg-surface p-5 md:p-8"
      >
        {activeTab === 'stats' && <StatsTab {...tabProps} />}
        {activeTab === 'announcements' && (
          <AnnouncementsTab
            announcements={announcements}
            userRole={userRole}
            selectedClientIds={[]}
          />
        )}
        {activeTab === 'formCheck' && <FormCheckTab {...tabProps} />}
        {activeTab === 'daily' && <DailyLogTab {...tabProps} />}
        {activeTab === 'nutrition' && (
          <NutritionTab {...tabProps} onDownloadImage={onDownloadImage} />
        )}
        {activeTab === 'workout' && (
          <WorkoutTab
            targetId={targetId}
            currentUserId={currentUserId}
            onDownloadImage={onDownloadImage}
          />
        )}
        {activeTab === 'messages' && <MessagesTab {...tabProps} />}
      </div>
    </div>
  )
}
