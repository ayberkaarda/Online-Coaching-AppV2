import { TREND_RANGE_DAYS, useProgressTrend, type TrendRangeDays } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { WeightChart } from '../../components/progress/WeightChart'
import { WeightEntry } from '../../components/progress/WeightEntry'
import {
  Body,
  Button,
  ChipGroup,
  ErrorState,
  ListRow,
  Screen,
  ScreenTitle,
  SectionHeader,
  Skeleton,
  type ChipOption,
} from '../../components/ui'
import { formatNumber, parseDay, relativeDay } from '../../lib/format'
import { useCurrentUserId } from '../../lib/useCurrentUserId'
import { useRefresh } from '../../lib/useRefresh'

const RANGES: ChipOption<TrendRangeDays>[] = TREND_RANGE_DAYS.map((days) => ({
  value: days,
  label: `${days} gün`,
}))
const LIST_PAGE = 7

// Progress tab: enter today's weight, see where it is going, send a form.
export default function ProgressScreen() {
  const router = useRouter()
  const userId = useCurrentUserId()
  const [range, setRange] = useState<TrendRangeDays>(30)
  const [showAll, setShowAll] = useState(false)
  const trend = useProgressTrend(userId, range)
  const { refreshing, onRefresh } = useRefresh()

  const measured = (trend.data?.points ?? []).filter((point) => point.weight_kg !== null).reverse()
  const visible = showAll ? measured : measured.slice(0, LIST_PAGE)

  return (
    <Screen edgeTop onRefresh={onRefresh} refreshing={refreshing}>
      <ScreenTitle title="İlerleme" />
      {userId ? <WeightEntry clientId={userId} /> : null}

      <ListRow
        icon="camera"
        title="Form gönder"
        detail="Fotoğraf ve kilonu gönder, koçunun yanıtlarını oku"
        onPress={() => router.push('/form-check')}
      />

      <View style={{ gap: 16 }}>
        <ChipGroup label="Zaman aralığı" options={RANGES} value={range} onChange={setRange} fill />
        {trend.isLoading ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Kilo yükleniyor">
            <Skeleton height={248} />
          </View>
        ) : trend.isError || !trend.data ? (
          <ErrorState message="Kilo geçmişi yüklenemedi" onRetry={() => void trend.refetch()} />
        ) : measured.length === 0 ? (
          <Body color="textSecondary">
            {`Son ${range} günde kilo girmedin. İlk ölçümün burada görünür.`}
          </Body>
        ) : (
          <WeightChart key={range} trend={trend.data} />
        )}
      </View>

      {measured.length > 0 ? (
        <View style={{ gap: 4 }}>
          <SectionHeader title="Ölçümler" />
          <View>
            {visible.map((point, index) => (
              <ListRow
                key={point.date}
                divided={index > 0}
                title={relativeDay(parseDay(point.date))}
                value={`${formatNumber(point.weight_kg ?? 0, 1)} kg`}
              />
            ))}
          </View>
          {measured.length > LIST_PAGE ? (
            <Button
              title={showAll ? 'Daha az göster' : `Tümünü göster (${measured.length})`}
              variant="secondary"
              onPress={() => setShowAll((value) => !value)}
            />
          ) : null}
        </View>
      ) : null}
    </Screen>
  )
}
