import { useProfile } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { SettingsSheet } from '../../components/SettingsSheet'
import { WeekStrip } from '../../components/today/WeekStrip'
import { WorkoutBlock } from '../../components/today/WorkoutBlock'
import {
  ErrorState,
  GUTTER,
  IconButton,
  ListRow,
  ProgressBar,
  Screen,
  ScreenTitle,
  Skeleton,
  SkeletonRows,
} from '../../components/ui'
import { longDate } from '../../lib/format'
import { todayTitle, type TodayTaskId } from '../../lib/today'
import { useCurrentUserId } from '../../lib/useCurrentUserId'
import { useRefresh } from '../../lib/useRefresh'
import { useToday } from '../../lib/useToday'
import { startWorkout } from '../../lib/workout/activeWorkout'

const TASK_ICON = {
  meal: 'utensils',
  message: 'message-circle',
  form: 'camera',
  weight: 'chart-line',
} as const

const TASK_ROUTE: Record<TodayTaskId, '/nutrition' | '/chat' | '/form-check' | '/progress'> = {
  meal: '/nutrition',
  message: '/chat',
  form: '/form-check',
  weight: '/progress',
}

// "Bugün": what is due today, in the order the client will do it.
export default function TodayScreen() {
  const router = useRouter()
  const userId = useCurrentUserId()
  const profile = useProfile(userId)
  const today = useToday(userId)
  const { refreshing, onRefresh } = useRefresh()
  const [settingsOpen, setSettingsOpen] = useState(false)

  const { active, exercises, finishedSets, notes, hasPlan } = today.workout
  const showBlock = active !== null || (exercises.length > 0 && finishedSets === null)
  // "Nothing to do" is only true when everything was loaded.
  const titleKnown = !today.loading && !(today.failed && today.openCount === 0)
  const hasAnything = today.tasks.length > 0 || finishedSets !== null

  function openWorkout() {
    if (!active && userId) startWorkout(userId, exercises)
    router.push('/workout-session')
  }

  return (
    <Screen
      edgeTop
      onRefresh={onRefresh}
      refreshing={refreshing}
      contentStyle={{ flexGrow: 1, gap: 20 }}
    >
      <ScreenTitle
        overline={longDate(new Date())}
        title={titleKnown ? todayTitle(today.openCount, hasAnything) : 'Bugün'}
        action={
          <IconButton
            name="settings"
            onPress={() => setSettingsOpen(true)}
            accessibilityLabel="Ayarlar"
          />
        }
      />

      {today.loading ? (
        <View style={{ gap: 12 }}>
          <View style={{ marginHorizontal: -GUTTER }}>
            <Skeleton height={284} />
          </View>
          <SkeletonRows rows={3} label="Bugünün işleri yükleniyor" />
        </View>
      ) : (
        <>
          {showBlock ? (
            <WorkoutBlock exercises={exercises} active={active} onPress={openWorkout} />
          ) : null}

          <View>
            {!showBlock && finishedSets === null && hasPlan !== null ? (
              <ListRow
                icon="bed"
                title={hasPlan ? 'Bugün antrenman yok' : 'Aktif planın yok'}
                detail={
                  notes.length > 0
                    ? notes.join('\n')
                    : hasPlan
                      ? 'Programın Antrenman sekmesinde'
                      : 'Koçun plan atayınca burada görünür'
                }
                detailLines={6}
                onPress={() => router.navigate('/plan')}
              />
            ) : null}
            {today.tasks.map((task) => (
              <ListRow
                key={task.id}
                icon={TASK_ICON[task.id]}
                done={task.done}
                title={task.title}
                detail={task.detail}
                onPress={task.done ? undefined : () => router.navigate(TASK_ROUTE[task.id])}
              >
                {task.progress ? (
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar value={task.progress.value} max={task.progress.max} />
                  </View>
                ) : null}
              </ListRow>
            ))}
            {finishedSets !== null ? (
              <ListRow
                done
                title={
                  finishedSets > 0 ? `Antrenman bitti, ${finishedSets} set` : 'Antrenman bitti'
                }
              />
            ) : null}
            {today.failed ? (
              <ErrorState message="Bazı bilgiler yüklenemedi" onRetry={today.retry} />
            ) : null}
          </View>

          {/* An incomplete week would show days as empty that are not. */}
          {today.failed ? null : (
            <View style={{ marginTop: 'auto' }}>
              <WeekStrip week={today.week} streak={today.streak} />
            </View>
          )}
        </>
      )}

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        userName={profile.data?.full_name}
      />
    </Screen>
  )
}
