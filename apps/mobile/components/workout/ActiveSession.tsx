// The set screen: the exercise and its table scroll on top, the controls stay at the bottom
// where the thumb is, with one main action at a time.

import type { WorkoutLog } from '@repo/types'
import { useNotifier } from '@repo/api-client/notify'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { haptic } from '../../lib/motion'
import { useTheme } from '../../lib/theme'
import {
  askForExtraSet,
  extendRest,
  finishWorkout,
  logSet,
  selectExercise,
  skipRest,
  undoLastSet,
} from '../../lib/workout/activeWorkout'
import {
  countedSets,
  isExerciseDone,
  nextExercise,
  nextValues,
  previousSets,
  setsOf,
  type ActiveWorkout,
  type EffortScale,
  type SetValues,
} from '../../lib/workout/session'
import { Body, Button, GUTTER, Heading, Icon, IconButton, PressableScale } from '../ui'
import { ExerciseSheet, exerciseTarget, FreeExerciseForm } from './ExerciseSheet'
import { FinishSheet } from './FinishSheet'
import { RestBar } from './RestBar'
import { SetEntry } from './SetEntry'
import { SetTable } from './SetTable'
import { SyncLine } from './SyncLine'

/** Below this the controls use their smaller size, so the table keeps some room. */
const COMPACT_HEIGHT = 740
const LONG_NAME = 26

interface ActiveSessionProps {
  workout: ActiveWorkout
  logs: WorkoutLog[] | undefined
  /** Ids of all rows of the active plan, on every day. */
  planExerciseIds: string[]
  onClose: () => void
}

export function ActiveSession({ workout, logs, planExerciseIds, onClose }: ActiveSessionProps) {
  const theme = useTheme()
  const router = useRouter()
  const notify = useNotifier()
  const insets = useSafeAreaInsets()
  const compact = useWindowDimensions().height < COMPACT_HEIGHT
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const [sheet, setSheet] = useState<'exercises' | 'finish' | null>(null)
  const [scale, setScale] = useState<EffortScale>('rpe')
  const [edited, setEdited] = useState<{ token: string; values: SetValues } | null>(null)

  const index = workout.exercises.findIndex((item) => item.key === workout.currentKey)
  const exercise = workout.exercises[index] ?? null
  const logged = exercise ? setsOf(workout, exercise.key) : []
  const previous = exercise ? previousSets(logs, exercise, planExerciseIds, workout.id) : []

  // The entered values belong to one set. When the set or the exercise changes they start
  // again from the suggestion, without an effect that would show the old ones for a frame.
  const token = `${exercise?.key}:${logged.length}`
  const suggested = exercise ? nextValues(exercise, logged, previous, scale) : null
  const values = edited?.token === token ? edited.values : suggested

  const done =
    exercise !== null &&
    isExerciseDone(workout, exercise) &&
    !workout.extraKeys.includes(exercise.key)
  const upNext = done ? nextExercise(workout) : null
  const setNumber = countedSets(logged) + 1

  // Keep the active row in view when the table is longer than the space above the controls.
  useEffect(() => {
    const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50)
    if (logged.length === 0) clearTimeout(timer)
    return () => clearTimeout(timer)
  }, [logged.length])
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false })
  }, [exercise?.key])

  function change(update: (values: SetValues) => SetValues) {
    if (!suggested) return
    setEdited((current) => {
      const next = update(current?.token === token ? current.values : suggested)
      return { token, values: next }
    })
  }

  function save() {
    if (!values) return
    setScale(values.scale)
    if (logSet(values)) haptic.success()
  }

  function finish(difficulty: number | null) {
    const count = countedSets(workout.sets)
    if (!finishWorkout(difficulty)) return
    onClose()
    notify.success(count > 0 ? `Antrenman bitti, ${count} set` : 'Antrenman bitti')
  }

  const saveTitle =
    values?.setType === 'warmup' ? 'Isınma setini kaydet' : `${setNumber}. seti kaydet`

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: GUTTER,
          paddingTop: 4,
        }}
      >
        <IconButton
          name="arrow-left"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityLabel="Geri, antrenman sürer"
          style={{ marginLeft: -11 }}
        />
        <PressableScale
          onPress={() => setSheet('exercises')}
          accessibilityRole="button"
          accessibilityLabel={
            exercise
              ? `Hareket ${index + 1} / ${workout.exercises.length}. Listeyi aç`
              : 'Hareketler'
          }
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flex: 1 }}
        >
          <Body variant="label" color="textPrimary">
            {exercise ? `Hareket ${index + 1} / ${workout.exercises.length}` : 'Hareketler'}
          </Body>
          <Icon name="chevron-down" size={16} color={theme.colors.textPrimary} />
        </PressableScale>
        <Button title="Bitir" variant="ghost" onPress={() => setSheet('finish')} />
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
      >
        {exercise ? (
          <>
            <Heading
              variant={exercise.name.length > LONG_NAME || compact ? 'displayMd' : 'displayLg'}
              style={{ marginTop: 4 }}
            >
              {exercise.name}
            </Heading>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                marginBottom: compact ? 4 : 10,
              }}
            >
              <Body variant="bodySm" color="textSecondary" style={{ flex: 1 }}>
                {exerciseTarget(exercise)}
              </Body>
              {exercise.videoUrl ? (
                <Button
                  title="Video"
                  icon="play"
                  variant="ghost"
                  accessibilityLabel={`${exercise.name} videosunu aç`}
                  onPress={() => {
                    Linking.openURL(exercise.videoUrl ?? '').catch(() =>
                      notify.error('Video açılamadı.')
                    )
                  }}
                />
              ) : null}
            </View>
            <SetTable
              key={exercise.key}
              logged={logged}
              planned={exercise.sets}
              previous={previous}
              draft={done ? null : values}
              scale={values?.scale ?? scale}
              rowHeight={compact ? 44 : 48}
            />
            <SyncLine onUndo={workout.sets.length > 0 ? undoLastSet : undefined} />
          </>
        ) : (
          <View style={{ gap: 16, paddingTop: 12 }}>
            <Heading variant="displayLg">İlk hareketini ekle</Heading>
            <FreeExerciseForm />
          </View>
        )}
      </ScrollView>

      {workout.rest ? (
        <RestBar rest={workout.rest} onExtend={extendRest} onSkip={skipRest} />
      ) : null}

      {exercise && values ? (
        <View
          style={{
            paddingHorizontal: GUTTER,
            paddingTop: compact ? 8 : 14,
            paddingBottom: Math.max(insets.bottom, 12),
            gap: compact ? 8 : 12,
          }}
        >
          {done ? (
            <>
              <Button title="Bir set daha" variant="secondary" onPress={askForExtraSet} />
              {upNext ? (
                <Button
                  title={`Sıradaki: ${upNext.name}`}
                  size="lg"
                  onPress={() => selectExercise(upNext.key)}
                />
              ) : (
                <Button title="Antrenmanı bitir" size="lg" onPress={() => setSheet('finish')} />
              )}
            </>
          ) : (
            <>
              <SetEntry key={token} values={values} onChange={change} compact={compact} />
              <Button title={saveTitle} size="lg" onPress={save} />
            </>
          )}
        </View>
      ) : null}

      <ExerciseSheet
        visible={sheet === 'exercises'}
        onClose={() => setSheet(null)}
        workout={workout}
      />
      <FinishSheet
        visible={sheet === 'finish'}
        onClose={() => setSheet(null)}
        workout={workout}
        onFinish={finish}
      />
    </KeyboardAvoidingView>
  )
}
