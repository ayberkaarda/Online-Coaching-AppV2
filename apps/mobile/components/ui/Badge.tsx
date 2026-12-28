// Small status label. The text always carries the meaning; the colour only supports it.

import { View, type ViewStyle } from 'react-native'

import { useTheme, type ColorToken } from '../../lib/theme'
import { Body } from './Text'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'

const TONE_COLOR: Record<Tone, ColorToken> = {
  neutral: 'textSecondary',
  accent: 'accent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info',
}

interface BadgeProps {
  label: string
  tone?: Tone
  style?: ViewStyle
}

export function Badge({ label, tone = 'neutral', style }: BadgeProps) {
  const theme = useTheme()
  const token = TONE_COLOR[tone]
  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          flexShrink: 0,
          backgroundColor: theme.colors.surfaceSunken,
          borderRadius: theme.radius.sm,
          paddingHorizontal: 8,
          paddingVertical: 2,
        },
        style,
      ]}
    >
      <Body variant="caption" color={token}>
        {label}
      </Body>
    </View>
  )
}
