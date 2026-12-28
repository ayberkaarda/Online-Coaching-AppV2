import { useMesocycles, useWorkoutLogs, useWorkoutPlanExercises } from '@repo/api-client'
import { estimate1RM } from '@repo/domain'
import type { Tables, WorkoutLog } from '@repo/types'
import { useMemo } from 'react'
import { View } from 'react-native'

import {
  Body,
  EmptyState,
  ErrorState,
  Heading,
  ListRow,
  Screen,
  SectionHeader,
  SkeletonRows,
} from '../components/ui'
import { formatNumber } from '../lib/format'
import { useCurrentUserId } from '../lib/useCurrentUserId'
import { useRefresh } from '../lib/useRefresh'

const GOAL_LABEL: Record<Tables<'mesocycles'>['goal'], string> = {
  bulk: 'Kütle',
  cut: 'Yağ yakımı',
  recomp: 'Vücut kompozisyonu',
  contest_prep: 'Yarışma hazırlığı',
}

const nameKey = (name: string): string => name.trim().toLocaleLowerCase('tr-TR')

/** Highest Epley estimate per exercise name. A maximum belongs to the lift, not to a plan row. */
function bestEstimates(logs: readonly WorkoutLog[] | undefined): Map<string, number> {
  const best = new Map<string, number>()
  for (const log of logs ?? []) {
    if (log.weight_kg === null || log.reps === null || log.reps < 1) continue
    const key = nameKey(log.exercise_name)
    const estimate = estimate1RM(log.weight_kg, log.reps, 'epley')
    if (estimate > (best.get(key) ?? 0)) best.set(key, estimate)
  }
  return best
}

// Training blocks and estimated one-rep maxima. Read only. The weekly targets that used to be
// repeated here are on the workout tab, next to each exercise.
export default function PeriodizationScreen() {
  const userId = useCurrentUserId()
  const blocks = useMesocycles(userId)
  const plan = useWorkoutPlanExercises(userId)
  const logs = useWorkoutLogs(userId)
  const { refreshing, onRefresh } = useRefresh()

  const estimates = useMemo(() => bestEstimates(logs.data), [logs.data])
  const exercises = useMemo(() => {
    const names = new Map<string, string>()
    for (const row of plan.data ?? []) {
      const name = row.name?.trim()
      if (name && !names.has(nameKey(name))) names.set(nameKey(name), name)
    }
    return [...names].sort(([, a], [, b]) => a.localeCompare(b, 'tr'))
  }, [plan.data])

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 32 }}>
      <View style={{ gap: 12 }}>
        <Heading variant="displayLg">Dönemler</Heading>
        {blocks.isLoading ? (
          <SkeletonRows rows={2} label="Dönemler yükleniyor" />
        ) : blocks.isError ? (
          <ErrorState message="Dönemler yüklenemedi" onRetry={() => void blocks.refetch()} />
        ) : (blocks.data ?? []).length === 0 ? (
          <EmptyState
            title="Dönem tanımlı değil"
            description="Koçun planını dönemlere ayırınca burada görünür."
          />
        ) : (
          <View>
            {(blocks.data ?? []).map((block, index) => (
              <ListRow
                key={block.id}
                divided={index > 0}
                title={block.name}
                detail={[
                  GOAL_LABEL[block.goal],
                  block.deload_week === null ? null : `${block.deload_week}. hafta hafif`,
                ]
                  .filter((part) => part)
                  .join(', ')}
                value={`${block.weeks} hafta`}
              />
            ))}
          </View>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <SectionHeader title="Tahmini maksimumlar" />
        <Body variant="bodySm" color="textSecondary">
          Girdiğin setlerden hesaplanan tek tekrar maksimumu. Deneme değil, tahmindir.
        </Body>
        {logs.isLoading || plan.isLoading ? (
          <SkeletonRows rows={4} label="Tahminler yükleniyor" />
        ) : logs.isError || plan.isError ? (
          <ErrorState
            message="Tahminler yüklenemedi"
            onRetry={() => {
              void logs.refetch()
              void plan.refetch()
            }}
          />
        ) : exercises.length === 0 ? (
          <Body color="textSecondary">Planında hareket yok.</Body>
        ) : (
          <View>
            {exercises.map(([key, name], index) => {
              const estimate = estimates.get(key)
              return (
                <ListRow
                  key={key}
                  divided={index > 0}
                  title={name}
                  value={estimate === undefined ? 'Set yok' : `${formatNumber(estimate, 1)} kg`}
                />
              )
            })}
          </View>
        )}
      </View>
    </Screen>
  )
}
