// Large vertical stepper: plus, the value, minus. Holding a button repeats it. The value is a
// text field too, for a number that is far away.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'

import { formatNumber, parseDecimal } from '../../lib/format'
import { haptic } from '../../lib/motion'
import { useTheme } from '../../lib/theme'
import { Icon, PressableScale } from '../ui'

const REPEAT_MS = 110

interface StepperProps {
  /** Visible label above the box; a node, because one of them is a switch. */
  label: ReactNode
  /** Name for screen readers, e.g. "Ağırlık, kilogram". */
  name: string
  value: number | null
  onStep: (direction: 1 | -1) => void
  onChange: (value: number | null) => void
  keyboard: 'decimal-pad' | 'number-pad'
  buttonHeight: number
}

export function Stepper({
  label,
  name,
  value,
  onStep,
  onChange,
  keyboard,
  buttonHeight,
}: StepperProps) {
  const theme = useTheme()
  const [draft, setDraft] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const step = useRef(onStep)
  useEffect(() => {
    step.current = onStep
  })

  const stop = () => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])

  const button = (direction: 1 | -1) => (
    <PressableScale
      onPress={() => {
        haptic.light()
        onStep(direction)
      }}
      onLongPress={() => {
        stop()
        timer.current = setInterval(() => step.current(direction), REPEAT_MS)
      }}
      delayLongPress={350}
      onPressOut={stop}
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${direction === 1 ? 'artır' : 'azalt'}`}
      style={[styles.button, { height: buttonHeight }]}
    >
      <Icon name={direction === 1 ? 'plus' : 'minus'} size={20} color={theme.colors.textPrimary} />
    </PressableScale>
  )

  const text = draft ?? (value === null ? '' : formatNumber(value))

  return (
    <View style={styles.column}>
      {label}
      <View
        style={{
          borderWidth: draft === null ? 1 : 2,
          // The thicker ring grows outwards, so the value does not move.
          margin: draft === null ? 0 : -1,
          borderColor: draft === null ? theme.colors.borderControl : theme.colors.focusRing,
          borderRadius: theme.radius.control,
          backgroundColor: theme.colors.surface,
          overflow: 'hidden',
        }}
      >
        {button(1)}
        <TextInput
          value={text}
          placeholder="–"
          placeholderTextColor={theme.colors.textSecondary}
          keyboardType={keyboard}
          returnKeyType="done"
          selectTextOnFocus
          maxFontSizeMultiplier={1.2}
          accessibilityLabel={name}
          onFocus={() => setDraft(value === null ? '' : formatNumber(value).replace(/\./g, ''))}
          onChangeText={(next) => {
            setDraft(next)
            onChange(parseDecimal(next))
          }}
          onBlur={() => setDraft(null)}
          style={[
            styles.value,
            theme.typography.monoLg,
            {
              // Four digits and a decimal still fit a third of a small phone.
              fontSize: text.length > 5 ? 21 : 30,
              color: theme.colors.textPrimary,
              backgroundColor: theme.colors.surfaceSunken,
            },
          ]}
        />
        {button(-1)}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  column: { flex: 1, minWidth: 0 },
  button: { alignItems: 'center', justifyContent: 'center' },
  value: {
    height: 48,
    width: '100%',
    paddingVertical: 0,
    paddingHorizontal: 4,
    textAlign: 'center',
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
})
