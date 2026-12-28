// Adds a meal to today. Only the description is required; an empty macro stays empty and is
// never saved as zero.

import { useCreateNutritionLog } from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { useState } from 'react'
import { View } from 'react-native'

import { parseDecimal } from '../../lib/format'
import { Body, Button, Input, Sheet } from '../ui'

const FIELDS = [
  { key: 'kcal', label: 'Kalori', unit: 'kcal' },
  { key: 'protein_g', label: 'Protein', unit: 'g' },
  { key: 'carb_g', label: 'Karbonhidrat', unit: 'g' },
  { key: 'fat_g', label: 'Yağ', unit: 'g' },
] as const

type MacroKey = (typeof FIELDS)[number]['key']
const EMPTY: Record<MacroKey, string> = { kcal: '', protein_g: '', carb_g: '', fat_g: '' }

interface MealSheetProps {
  clientId: string
  visible: boolean
  onClose: () => void
}

export function MealSheet({ clientId, visible, onClose }: MealSheetProps) {
  const create = useCreateNutritionLog()
  const [description, setDescription] = useState('')
  const [macros, setMacros] = useState(EMPTY)
  const [invalid, setInvalid] = useState<MacroKey | null>(null)

  function save() {
    const text = description.trim()
    if (text.length === 0) return
    const wrong = FIELDS.find(
      ({ key }) => macros[key].trim() !== '' && parseDecimal(macros[key]) === null
    )
    setInvalid(wrong?.key ?? null)
    if (wrong) return
    create.mutate(
      {
        clientId,
        description: text,
        kcal: parseDecimal(macros.kcal),
        protein_g: parseDecimal(macros.protein_g),
        carb_g: parseDecimal(macros.carb_g),
        fat_g: parseDecimal(macros.fat_g),
        log_date: todayIsoDate(),
      },
      {
        onSuccess: () => {
          setDescription('')
          setMacros(EMPTY)
          onClose()
        },
      }
    )
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Öğün ekle">
      <Input
        label="Ne yedin?"
        placeholder="Örn. Izgara tavuk ve pilav"
        value={description}
        onChangeText={setDescription}
        editable={!create.isPending}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {FIELDS.map(({ key, label, unit }) => (
          <Input
            key={key}
            containerStyle={{ flexBasis: '45%', flexGrow: 1 }}
            label={label}
            suffix={unit}
            keyboardType="decimal-pad"
            value={macros[key]}
            onChangeText={(value) => {
              setMacros((current) => ({ ...current, [key]: value }))
              setInvalid(null)
            }}
            editable={!create.isPending}
            error={invalid === key ? 'Sayı yaz.' : null}
            mono
          />
        ))}
      </View>
      <Body variant="bodySm" color="textSecondary">
        Bilmediğin değeri boş bırak.
      </Body>
      {create.isError ? (
        <Body variant="bodySm" color="danger" accessibilityRole="alert">
          Öğün kaydedilemedi. Bağlantını kontrol et, sonra yeniden dene.
        </Body>
      ) : null}
      <Button
        title="Öğünü kaydet"
        size="lg"
        onPress={save}
        pending={create.isPending}
        disabled={description.trim().length === 0}
      />
    </Sheet>
  )
}
