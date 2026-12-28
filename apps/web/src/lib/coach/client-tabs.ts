// The sections of the client page. The keys are part of the URL and of links from the queue.

export const CLIENT_TABS = [
  { key: 'overview', label: 'Özet' },
  { key: 'workout', label: 'Antrenman' },
  { key: 'nutrition', label: 'Beslenme' },
  { key: 'stats', label: 'Ölçüm' },
  { key: 'formCheck', label: 'Form check' },
  { key: 'daily', label: 'Günlük' },
  { key: 'announcements', label: 'Duyuru' },
  { key: 'messages', label: 'Sohbet' },
] as const

export type ClientTab = (typeof CLIENT_TABS)[number]['key']

/** Where the chat has its own column, a chat tab would show the same thing twice. */
export function visibleTabs(hasChatColumn: boolean): readonly (typeof CLIENT_TABS)[number][] {
  return hasChatColumn ? CLIENT_TABS.filter((tab) => tab.key !== 'messages') : CLIENT_TABS
}

export function parseTab(value: string | null, hasChatColumn: boolean): ClientTab {
  return visibleTabs(hasChatColumn).find((tab) => tab.key === value)?.key ?? 'overview'
}
