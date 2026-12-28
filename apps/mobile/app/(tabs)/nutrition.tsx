import {
  sumNutritionLogsForDate,
  useDeleteNutritionLog,
  useNutritionLogs,
  useNutritionTargets,
  type NutritionLog,
} from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { useState } from 'react'
import { View } from 'react-native'

import { MacroBars } from '../../components/nutrition/MacroBars'
import { MealSheet } from '../../components/nutrition/MealSheet'
import {
  Body,
  Button,
  ErrorState,
  IconButton,
  Screen,
  ScreenTitle,
  SectionHeader,
  SkeletonRows,
} from '../../components/ui'
import { formatNumber } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { useCurrentUserId } from '../../lib/useCurrentUserId'
import { useRefresh } from '../../lib/useRefresh'

function macroLine(log: NutritionLog): string {
  const parts = [
    log.kcal === null ? null : `${formatNumber(log.kcal, 0)}\u00a0kcal`,
    log.protein_g === null ? null : `${formatNumber(log.protein_g, 0)}\u00a0g\u00a0protein`,
    log.carb_g === null ? null : `${formatNumber(log.carb_g, 0)}\u00a0g\u00a0karbonhidrat`,
    log.fat_g === null ? null : `${formatNumber(log.fat_g, 0)}\u00a0g\u00a0yağ`,
  ].filter((part) => part !== null)
  return parts.length > 0 ? parts.join(', ') : 'Değer girilmedi'
}

// Nutrition tab: totals against the targets, add a meal, today's meals.
export default function NutritionScreen() {
  const theme = useTheme()
  const userId = useCurrentUserId()
  const logs = useNutritionLogs(userId)
  const targets = useNutritionTargets(userId)
  const remove = useDeleteNutritionLog()
  const { refreshing, onRefresh } = useRefresh()
  const [adding, setAdding] = useState(false)

  const today = todayIsoDate()
  const meals = (logs.data ?? []).filter((log) => log.log_date === today)
  const loading = logs.isLoading || targets.isLoading

  return (
    <Screen edgeTop onRefresh={onRefresh} refreshing={refreshing}>
      <ScreenTitle title="Beslenme" />

      {loading ? (
        <SkeletonRows rows={5} label="Beslenme yükleniyor" />
      ) : logs.isError || targets.isError ? (
        <ErrorState
          message="Beslenme bilgileri yüklenemedi"
          onRetry={() => {
            void logs.refetch()
            void targets.refetch()
          }}
        />
      ) : (
        <>
          <MacroBars
            totals={sumNutritionLogsForDate(logs.data ?? [], today)}
            targets={targets.data ?? null}
          />
          <Button title="Öğün ekle" size="lg" onPress={() => setAdding(true)} />

          <View style={{ gap: 4 }}>
            <SectionHeader title="Bugünkü öğünler" />
            {meals.length === 0 ? (
              <Body color="textSecondary">Bugün öğün girmedin.</Body>
            ) : (
              meals.map((log, index) => (
                <View
                  key={log.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 12,
                    paddingVertical: 10,
                    borderTopWidth: index === 0 ? 0 : 1,
                    borderTopColor: theme.colors.border,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2, paddingTop: 2 }}>
                    <Body variant="bodyStrong">{log.description}</Body>
                    <Body variant="bodySm" color="textSecondary">
                      {macroLine(log)}
                    </Body>
                  </View>
                  <IconButton
                    name="trash-2"
                    size={20}
                    color="textSecondary"
                    disabled={remove.isPending}
                    onPress={() => {
                      if (userId) remove.mutate({ id: log.id, clientId: userId })
                    }}
                    accessibilityLabel={`${log.description} öğününü sil`}
                    style={{ marginRight: -12 }}
                  />
                </View>
              ))
            )}
          </View>
        </>
      )}

      {userId ? (
        <MealSheet clientId={userId} visible={adding} onClose={() => setAdding(false)} />
      ) : null}
    </Screen>
  )
}
