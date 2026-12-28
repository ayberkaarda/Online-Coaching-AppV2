// How the client used the app in the last two weeks (ADR-0028). Day precision only: times are
// neither sent nor shown. Read only.

import { activityEventLabel, formatDurationLabel, useCoachActivitySummary } from '@repo/api-client'
import { View } from 'react-native'

import { parseDay, relativeDay } from '../../lib/format'
import { Body, ErrorState, ListRow, SectionHeader, SkeletonRows } from '../ui'

const WINDOW_DAYS = 14

export function CoachActivityPanel({ clientId }: { clientId: string }) {
  const summary = useCoachActivitySummary(clientId, { days: WINDOW_DAYS })
  const days = summary.data?.days ?? []
  const totalSeconds = days.reduce((total, day) => total + day.totalDurationSec, 0)
  const events = new Map<string, number>()
  for (const day of days) {
    for (const [type, count] of Object.entries(day.eventCounts)) {
      events.set(type, (events.get(type) ?? 0) + (count ?? 0))
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <SectionHeader title="Uygulama kullanımı" />
      {summary.isLoading ? (
        <SkeletonRows rows={3} label="Kullanım yükleniyor" />
      ) : summary.isError ? (
        <ErrorState message="Kullanım yüklenemedi" onRetry={() => void summary.refetch()} />
      ) : days.length === 0 ? (
        <Body color="textSecondary">
          Son 14 günde kayıt yok. Danışan kullanım paylaşımına izin vermemiş olabilir.
        </Body>
      ) : (
        <>
          <Body color="textSecondary">
            {`Son 14 günde ${days.length} gün, toplam ${formatDurationLabel(totalSeconds)}.`}
          </Body>
          <View>
            {[...events]
              .filter(([, count]) => count > 0)
              .map(([type, count], index) => (
                <ListRow
                  key={type}
                  divided={index > 0}
                  title={activityEventLabel(type)}
                  value={String(count)}
                />
              ))}
          </View>
          <Body variant="label" color="textSecondary" style={{ paddingTop: 12 }}>
            Gün gün süre
          </Body>
          <View>
            {days.map((day, index) => (
              <ListRow
                key={day.date}
                divided={index > 0}
                title={relativeDay(parseDay(day.date))}
                value={formatDurationLabel(day.totalDurationSec)}
              />
            ))}
          </View>
        </>
      )}
    </View>
  )
}
