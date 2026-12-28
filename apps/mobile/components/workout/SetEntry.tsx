// The entry controls at the bottom of the set screen: three steppers and the set type.

import { View } from 'react-native'

import { useTheme } from '../../lib/theme'
import {
  LIMITS,
  stepEffort,
  stepReps,
  stepWeight,
  type SetType,
  type SetValues,
} from '../../lib/workout/session'
import { Body, ChipGroup, PressableScale, type ChipOption } from '../ui'
import { Stepper } from './Stepper'

const SET_TYPES: readonly ChipOption<SetType>[] = [
  { value: 'warmup', label: 'Isınma' },
  { value: 'working', label: 'Çalışma' },
  { value: 'drop', label: 'Düşüş' },
  { value: 'failure', label: 'Başarısızlık' },
]

interface SetEntryProps {
  values: SetValues
  onChange: (change: (values: SetValues) => SetValues) => void
  compact: boolean
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function StepperLabel({ children }: { children: string }) {
  return (
    <Body
      variant="caption"
      maxFontSizeMultiplier={1.3}
      style={{ textAlign: 'center', paddingBottom: 6 }}
    >
      {children}
    </Body>
  )
}

export function SetEntry({ values, onChange, compact }: SetEntryProps) {
  const theme = useTheme()
  const { scale } = values
  const other = scale === 'rpe' ? 'rir' : 'rpe'
  const buttonHeight = compact ? 44 : 46

  return (
    <View style={{ gap: compact ? 8 : 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <Stepper
          label={<StepperLabel>Kg</StepperLabel>}
          name="Ağırlık, kilogram"
          value={values.weightKg}
          keyboard="decimal-pad"
          buttonHeight={buttonHeight}
          onStep={(direction) =>
            onChange((v) => ({ ...v, weightKg: stepWeight(v.weightKg, direction) }))
          }
          onChange={(next) =>
            onChange((v) => ({
              ...v,
              weightKg:
                next === null
                  ? null
                  : clamp(Math.round(next * 100) / 100, LIMITS.weight.min, LIMITS.weight.max),
            }))
          }
        />
        <Stepper
          label={<StepperLabel>Tekrar</StepperLabel>}
          name="Tekrar"
          value={values.reps}
          keyboard="number-pad"
          buttonHeight={buttonHeight}
          onStep={(direction) => onChange((v) => ({ ...v, reps: stepReps(v.reps, direction) }))}
          onChange={(next) =>
            onChange((v) => ({
              ...v,
              // An emptied field keeps the last valid number: a set needs reps.
              reps:
                next === null ? v.reps : clamp(Math.round(next), LIMITS.reps.min, LIMITS.reps.max),
            }))
          }
        />
        <Stepper
          label={
            <PressableScale
              onPress={() => onChange((v) => ({ ...v, scale: other, effort: null }))}
              hitSlop={{ top: 16, bottom: 4, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Zorluk ölçüsü ${scale.toUpperCase()}. ${other.toUpperCase()} ile gir`}
              style={{
                flexDirection: 'row',
                alignSelf: 'center',
                alignItems: 'center',
                height: 24,
                paddingBottom: 6,
              }}
            >
              <Body variant="caption" maxFontSizeMultiplier={1.3}>
                {scale.toUpperCase()}
              </Body>
              <Body
                variant="caption"
                color="textSecondary"
                maxFontSizeMultiplier={1.3}
                style={{ fontFamily: theme.fontFamily.bodyRegular }}
              >
                {` / ${other.toUpperCase()}`}
              </Body>
            </PressableScale>
          }
          name={scale === 'rpe' ? 'Zorluk, RPE' : 'Kalan tekrar, RIR'}
          value={values.effort}
          keyboard="number-pad"
          buttonHeight={buttonHeight}
          onStep={(direction) =>
            onChange((v) => ({ ...v, effort: stepEffort(v.effort, direction, v.scale) }))
          }
          onChange={(next) =>
            onChange((v) => ({
              ...v,
              effort:
                next === null
                  ? null
                  : clamp(Math.round(next), LIMITS[v.scale].min, LIMITS[v.scale].max),
            }))
          }
        />
      </View>
      <ChipGroup
        label="Set türü"
        options={SET_TYPES}
        value={values.setType}
        onChange={(setType) => onChange((v) => ({ ...v, setType }))}
        fill
      />
    </View>
  )
}
