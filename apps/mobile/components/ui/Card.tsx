// Surface with a 1px border, no shadow. For a group that has to be one object (a form); lists
// use plain rows.

import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

import { useTheme } from '../../lib/theme'

interface CardProps {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}

export function Card({ children, style }: CardProps) {
  const theme = useTheme()
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.card,
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}
