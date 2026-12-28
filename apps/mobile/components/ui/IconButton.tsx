// Icon-only button with a 44 px target. The label is required: it is the only name it has.

import type { StyleProp, ViewStyle } from 'react-native'

import { useTheme, type ColorToken } from '../../lib/theme'
import { Icon, type IconName } from './Icon'
import { PressableScale } from './PressableScale'

interface IconButtonProps {
  name: IconName
  onPress: () => void
  accessibilityLabel: string
  color?: ColorToken
  size?: number
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}

export function IconButton({
  name,
  onPress,
  accessibilityLabel,
  color = 'textPrimary',
  size = 22,
  disabled = false,
  style,
}: IconButtonProps) {
  const theme = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={[
        {
          width: 44,
          height: 44,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radius.control,
        },
        style,
        disabled && { opacity: 0.45 },
      ]}
    >
      <Icon name={name} size={size} color={theme.colors[color]} />
    </PressableScale>
  )
}
