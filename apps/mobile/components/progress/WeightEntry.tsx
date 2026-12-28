// Today's weight. One row per day: saving again replaces the weight and nothing else, so the
// measurements entered on the web for the same day are safe even before they are loaded.

import { useProgressEntries, useSaveWeight, validateProgressEntry } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { useState } from 'react'
import { View } from 'react-native'

import { formatNumber, parseDecimal } from '../../lib/format'
import { Button, Input } from '../ui'

const NO_OTHERS = { waist_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null, hip_cm: null }

export function WeightEntry({ clientId }: { clientId: string }) {
  const today = todayIsoDate()
  const entries = useProgressEntries(clientId)
  const saveWeight = useSaveWeight()
  const [weight, setWeight] = useState('')
  const [error, setError] = useState<string | null>(null)
  // A form sent this evening can already be stored under the next day (`latestEntryDate`); it is
  // then the weight to show and to change.
  const existing = entries.data?.filter((entry) => entry.entry_date >= today).at(-1)

  // Also reached from the keyboard, where the disabled button does not help.
  function save() {
    if (saveWeight.isPending) return
    const weightKg = parseDecimal(weight)
    const message =
      weightKg === null
        ? 'Kilonu sayı olarak yaz.'
        : validateProgressEntry({ weight_kg: weightKg, ...NO_OTHERS })
    setError(message)
    if (weightKg === null || message) return
    saveWeight.mutate(
      { clientId, entryDate: existing?.entry_date ?? today, weightKg },
      { onSuccess: () => setWeight('') }
    )
  }

  return (
    <View style={{ gap: 10 }}>
      <Input
        label="Bugünkü kilon"
        placeholder={
          existing?.weight_kg ? `Girildi: ${formatNumber(existing.weight_kg, 1)}` : 'Örn. 72,5'
        }
        suffix="kg"
        keyboardType="decimal-pad"
        value={weight}
        onChangeText={(text) => {
          setWeight(text)
          setError(null)
        }}
        onSubmitEditing={save}
        returnKeyType="done"
        editable={!saveWeight.isPending}
        error={error}
        mono
      />
      <Button
        // Once today's weight is in, changing it is the exception.
        variant={existing?.weight_kg ? 'secondary' : 'primary'}
        title={existing?.weight_kg ? 'Kiloyu değiştir' : 'Kiloyu kaydet'}
        onPress={save}
        pending={saveWeight.isPending}
        disabled={weight.trim().length === 0}
      />
    </View>
  )
}
