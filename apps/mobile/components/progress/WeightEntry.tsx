// Today's weight. One row per day: saving again replaces it, and the measurements entered on
// the web for the same day are sent along, because the upsert writes the whole row.

import {
  useProgressEntries,
  useUpsertProgressEntry,
  validateProgressEntry,
  type ProgressEntryValues,
} from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { useState } from 'react'
import { View } from 'react-native'

import { formatNumber, parseDecimal } from '../../lib/format'
import { Button, Input } from '../ui'

export function WeightEntry({ clientId }: { clientId: string }) {
  const today = todayIsoDate()
  const entries = useProgressEntries(clientId)
  const upsert = useUpsertProgressEntry()
  const [weight, setWeight] = useState('')
  const [error, setError] = useState<string | null>(null)
  const existing = entries.data?.find((entry) => entry.entry_date === today)

  function save() {
    const values: ProgressEntryValues = {
      weight_kg: parseDecimal(weight),
      waist_cm: existing?.waist_cm ?? null,
      chest_cm: existing?.chest_cm ?? null,
      arm_cm: existing?.arm_cm ?? null,
      thigh_cm: existing?.thigh_cm ?? null,
      hip_cm: existing?.hip_cm ?? null,
      notes: existing?.notes ?? null,
    }
    const message =
      values.weight_kg === null ? 'Kilonu sayı olarak yaz.' : validateProgressEntry(values)
    setError(message)
    if (message) return
    upsert.mutate({ clientId, entryDate: today, ...values }, { onSuccess: () => setWeight('') })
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
        editable={!upsert.isPending}
        error={error}
        mono
      />
      <Button
        // Once today's weight is in, changing it is the exception.
        variant={existing?.weight_kg ? 'secondary' : 'primary'}
        title={existing?.weight_kg ? 'Kiloyu değiştir' : 'Kiloyu kaydet'}
        onPress={save}
        pending={upsert.isPending}
        // Without today's row a save could erase the other measurements of the day.
        disabled={weight.trim().length === 0 || !entries.data}
      />
    </View>
  )
}
