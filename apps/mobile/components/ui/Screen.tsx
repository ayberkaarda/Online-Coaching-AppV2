// Screen shell: theme ground, 20 px gutters, safe areas, pull to refresh. `bleed` escapes the
// gutters for a full-width block.

import type { ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '../../lib/theme'

export const GUTTER = 20
export const bleed: ViewStyle = { marginHorizontal: -GUTTER, paddingHorizontal: GUTTER }

interface ScreenProps {
  children: ReactNode
  scroll?: boolean
  /** Centre the content vertically (sign-in, gate screens). */
  center?: boolean
  contentStyle?: StyleProp<ViewStyle>
  /** Add the top safe area; for screens without a navigator header. */
  edgeTop?: boolean
  onRefresh?: () => void
  refreshing?: boolean
}

export function Screen({
  children,
  scroll = true,
  center = false,
  contentStyle,
  edgeTop = false,
  onRefresh,
  refreshing = false,
}: ScreenProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()

  const padding: ViewStyle = {
    paddingHorizontal: GUTTER,
    paddingTop: (edgeTop ? insets.top : 0) + theme.spacing.lg,
    paddingBottom: insets.bottom + theme.spacing.xxl,
    gap: theme.spacing.xxl,
  }
  const ground = { backgroundColor: theme.colors.bg }

  if (!scroll) {
    return (
      <View style={[styles.flex, ground, padding, center && styles.center, contentStyle]}>
        {children}
      </View>
    )
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, ground]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[padding, center && styles.center, contentStyle]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
              colors={[theme.colors.accent]}
              progressBackgroundColor={theme.colors.surfaceRaised}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flexGrow: 1, justifyContent: 'center' },
})
