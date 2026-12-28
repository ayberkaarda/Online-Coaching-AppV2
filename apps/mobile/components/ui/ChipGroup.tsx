// A row of choices where one is active: set type, trend range, queue filter.

import { View, type StyleProp, type ViewStyle } from 'react-native'

import { useTheme } from '../../lib/theme'
import { PressableScale } from './PressableScale'
import { Body } from './Text'

export interface ChipOption<T extends string | number> {
  value: T
  label: string
  /** Read out instead of the label when the label alone is not enough. */
  accessibilityLabel?: string
}

interface ChipGroupProps<T extends string | number> {
  label: string
  options: readonly ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Stretch the chips over the full width. */
  fill?: boolean
  style?: StyleProp<ViewStyle>
}

export function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  fill = false,
  style,
}: ChipGroupProps<T>) {
  const theme = useTheme()
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[{ flexDirection: 'row', flexWrap: fill ? 'nowrap' : 'wrap', gap: 4 }, style]}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            style={{
              flexGrow: fill ? 1 : 0,
              flexShrink: 1,
              minHeight: 44,
              minWidth: 44,
              paddingHorizontal: fill ? 8 : 14,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radius.control,
              backgroundColor: selected ? theme.colors.textPrimary : theme.colors.surfaceSunken,
            }}
          >
            <Body
              variant="bodySmStrong"
              color={selected ? 'bg' : 'textPrimary'}
              numberOfLines={1}
              maxFontSizeMultiplier={fill ? 1.3 : undefined}
            >
              {option.label}
            </Body>
          </PressableScale>
        )
      })}
    </View>
  )
}
