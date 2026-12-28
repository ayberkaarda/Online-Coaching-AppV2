import { useProgressTrend } from '@repo/api-client'
import { View } from 'react-native'

import { WeightChart } from '../progress/WeightChart'
import { Body, ErrorState, SectionHeader, Skeleton } from '../ui'
import { CoachActivityPanel } from './CoachActivityPanel'
import { Suggestions } from './Suggestions'

export function ClientSummary({ clientId }: { clientId: string }) {
  const trend = useProgressTrend(clientId, 90)
  const measured = trend.data?.points.some((point) => point.weight_kg !== null)

  return (
    <View style={{ gap: 36 }}>
      <Suggestions clientId={clientId} />
      <View style={{ gap: 12 }}>
        <SectionHeader title="Kilo, son 90 gün" />
        {trend.isLoading ? (
          <Skeleton height={248} />
        ) : trend.isError || !trend.data ? (
          <ErrorState message="Kilo geçmişi yüklenemedi" onRetry={() => void trend.refetch()} />
        ) : measured ? (
          <WeightChart trend={trend.data} />
        ) : (
          <Body color="textSecondary">Bu sürede kilo girmedi.</Body>
        )}
      </View>
      <CoachActivityPanel clientId={clientId} />
    </View>
  )
}
