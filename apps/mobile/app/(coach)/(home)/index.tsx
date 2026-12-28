import { useCoachQueue, useProfiles, type CoachQueueKind } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { CoachSettingsButton } from '../../../components/coach/CoachSettingsButton'
import {
  Body,
  ChipGroup,
  EmptyState,
  ErrorState,
  ListRow,
  Screen,
  ScreenTitle,
  SkeletonRows,
  type ChipOption,
  type IconName,
} from '../../../components/ui'
import { longDate } from '../../../lib/format'
import { groupQueue, QUEUE_KINDS, queueDetail, queueTime, SECTION_FOR } from '../../../lib/queue'
import { useRefresh } from '../../../lib/useRefresh'

const KIND_ICON: Record<CoachQueueKind, IconName> = {
  form: 'camera',
  approval: 'clipboard-check',
  message: 'message-circle',
  silent: 'moon',
}

type Filter = 'all' | CoachQueueKind

// The coach's home: everything that waits, oldest first. A row opens the part of the client
// page where it is answered.
export default function QueueScreen() {
  const router = useRouter()
  const queue = useCoachQueue()
  const profiles = useProfiles()
  const { refreshing, onRefresh } = useRefresh()
  const [filter, setFilter] = useState<Filter>('all')

  const items = queue.data ?? []
  const kinds = QUEUE_KINDS.map(({ kind, label }) => ({
    kind,
    label,
    count: items.filter((item) => item.kind === kind).length,
  })).filter(({ count }) => count > 0)
  // A kind that was just finished must not leave an empty list behind.
  const active = filter !== 'all' && kinds.some(({ kind }) => kind === filter) ? filter : 'all'
  const now = new Date()
  const groups = groupQueue(
    active === 'all' ? items : items.filter((item) => item.kind === active),
    now
  )
  const options: ChipOption<Filter>[] = [
    { value: 'all', label: 'Hepsi' },
    ...kinds.map(({ kind, label, count }) => ({ value: kind, label: `${label} ${count}` })),
  ]
  const activeClients = (profiles.data ?? []).filter(
    (profile) => profile.role === 'client' && profile.is_active
  )
  const clear = activeClients.filter(
    (client) => !items.some((item) => item.clientId === client.id)
  ).length

  return (
    <Screen edgeTop onRefresh={onRefresh} refreshing={refreshing}>
      <ScreenTitle
        overline={longDate(now)}
        title={items.length > 0 ? `${items.length} iş bekliyor` : 'Sıra'}
        action={<CoachSettingsButton />}
      />

      {queue.isLoading ? (
        <SkeletonRows rows={6} label="Sıra yükleniyor" />
      ) : queue.isError ? (
        <ErrorState message="Sıra yüklenemedi" onRetry={() => void queue.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Bekleyen iş yok"
          description="Yeni form, mesaj ve onaylar geldiğinde burada sıralanır."
        />
      ) : (
        <>
          {kinds.length > 1 ? (
            <ChipGroup label="İş türü" options={options} value={active} onChange={setFilter} />
          ) : null}
          {groups.map((group) => (
            <View key={group.title}>
              <Body variant="label" color="textSecondary" accessibilityRole="header">
                {group.title}
              </Body>
              {group.items.map((item) => (
                <ListRow
                  key={item.key}
                  icon={KIND_ICON[item.kind]}
                  title={item.clientName}
                  detail={queueDetail(item, now)}
                  value={queueTime(item, now)}
                  onPress={() =>
                    router.push({
                      pathname: '/client/[id]',
                      params: { id: item.clientId, section: SECTION_FOR[item.kind] },
                    })
                  }
                />
              ))}
            </View>
          ))}
        </>
      )}

      {!queue.isLoading && !queue.isError && clear > 0 ? (
        <Body variant="bodySm" color="textSecondary">
          {items.length > 0
            ? `${clear} danışanda bekleyen iş yok`
            : `${clear} danışanın hepsi yolunda`}
        </Body>
      ) : null}
    </Screen>
  )
}
