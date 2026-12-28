'use client'

// The client's sections. They live on one page, so switching one never asks the server for the
// page again and a running workout keeps its timer.

import {
  Bell,
  ChartLine,
  ClipboardList,
  Dumbbell,
  ListChecks,
  MessageCircle,
  User,
  Utensils,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import type { JSX, ReactNode } from 'react'

import { useNotifications, useSession, useUnreadCount } from '@repo/api-client'

import { ShellNav, type ShellItem } from '@/components/shell/AppShell'
import { sectionHref, useOpenSection, useSectionLink } from '@/lib/client/sections'

export function ClientNav({ footer }: { footer: ReactNode }): JSX.Element {
  const pathname = usePathname()
  const { data: session } = useSession()
  const userId = session?.user.id
  const { data: unreadMessages = 0 } = useUnreadCount(userId)
  const { data: unreadNews } = useNotifications(userId, { unreadOnly: true })
  const open = useOpenSection()
  const handleNavigate = useSectionLink()

  const items: readonly ShellItem[] = [
    { href: sectionHref('today'), label: 'Bugün', icon: ListChecks },
    { href: sectionHref('workout'), label: 'Antrenman', icon: Dumbbell },
    { href: sectionHref('nutrition'), label: 'Beslenme', icon: Utensils },
    { href: sectionHref('stats'), label: 'İlerleme', icon: ChartLine },
    { href: sectionHref('daily'), label: 'Günlük', icon: ClipboardList, railOnly: true },
    {
      href: sectionHref('messages'),
      label: 'Sohbet',
      icon: MessageCircle,
      badge: { count: unreadMessages, label: 'okunmamış mesaj' },
    },
    {
      href: sectionHref('announcements'),
      label: 'Bildirimler',
      icon: Bell,
      railOnly: true,
      badge: { count: unreadNews?.length ?? 0, label: 'okunmamış bildirim' },
    },
    { href: '/profile', label: 'Hesap', icon: User, railOnly: true },
  ]

  return (
    <ShellNav
      label="Danışan paneli"
      items={items}
      activeHref={pathname === '/' ? sectionHref(open) : '/profile'}
      onNavigate={handleNavigate}
      footer={footer}
    />
  )
}
