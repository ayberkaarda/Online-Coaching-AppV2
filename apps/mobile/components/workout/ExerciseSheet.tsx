// All exercises of this workout, to jump between them, and the way to add one that is not in
// the plan.

import { useState } from 'react'
import { View } from 'react-native'

import { formatNumber } from '../../lib/format'
import { addFreeExercise, selectExercise } from '../../lib/workout/activeWorkout'
import {
  countedSets,
  isExerciseDone,
  setsOf,
  type ActiveWorkout,
  type WorkoutExercise,
} from '../../lib/workout/session'
import { Button, Input, ListRow, Sheet } from '../ui'

export function exerciseTarget(exercise: WorkoutExercise): string {
  if (exercise.sets === 0) return 'Plan dışı'
  const base = `${exercise.sets} set, ${exercise.reps} tekrar`
  return exercise.weightKg === null
    ? base
    : `${base}, hedef ${formatNumber(exercise.weightKg)}\u00a0kg`
}

export function FreeExerciseForm({ onAdded }: { onAdded?: () => void }) {
  const [name, setName] = useState('')
  const empty = name.trim().length === 0

  function add() {
    if (empty) return
    addFreeExercise(name)
    setName('')
    onAdded?.()
  }

  return (
    <View style={{ gap: 12 }}>
      <Input
        label="Plan dışı hareket"
        placeholder="Örn. Barfiks"
        value={name}
        onChangeText={setName}
        maxLength={120}
        returnKeyType="done"
        onSubmitEditing={add}
      />
      <Button title="Hareketi ekle" variant="secondary" onPress={add} disabled={empty} />
    </View>
  )
}

interface ExerciseSheetProps {
  visible: boolean
  onClose: () => void
  workout: ActiveWorkout
}

export function ExerciseSheet({ visible, onClose, workout }: ExerciseSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Hareketler">
      <View>
        {workout.exercises.map((exercise, index) => {
          const count = countedSets(setsOf(workout, exercise.key))
          const done = isExerciseDone(workout, exercise)
          const progress = exercise.sets > 0 ? `${count} / ${exercise.sets}` : `${count} set`
          return (
            <ListRow
              key={exercise.key}
              divided={index > 0}
              icon="dumbbell"
              iconColor={exercise.key === workout.currentKey ? 'accent' : 'textSecondary'}
              done={done}
              title={exercise.name}
              detail={exerciseTarget(exercise)}
              value={progress}
              onPress={() => {
                selectExercise(exercise.key)
                onClose()
              }}
              accessibilityLabel={`${exercise.name}, ${exerciseTarget(exercise)}, ${progress}${
                exercise.key === workout.currentKey ? ', açık' : ''
              }`}
            />
          )
        })}
      </View>
      <FreeExerciseForm onAdded={onClose} />
    </Sheet>
  )
}
