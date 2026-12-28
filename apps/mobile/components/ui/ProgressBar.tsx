// Straight progress line. The value is always written next to it, so the bar itself is hidden
// from screen readers.

import { View } from 'react-native'

import { useTheme } from '../../lib/theme'

interface ProgressBarProps {
  value: number
  max: number
  tone?: 'accent' | 'success'
}

export function ProgressBar({ value, max, tone = 'accent' }: ProgressBarProps) {
  const theme = useTheme()
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 6,
        borderRadius: 3,
        backgroundColor: theme.colors.accentSoft,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${ratio * 100}%`,
          height: '100%',
          borderRadius: 3,
          backgroundColor: theme.colors[tone],
        }}
      />
    </View>
  )
}
