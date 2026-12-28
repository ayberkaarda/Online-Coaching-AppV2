// Screen shell: theme ground, 20 px gutters, safe areas, pull to refresh. `bleed` escapes the
// gutters for a full-width block.

import { useRouter } from 'expo-router'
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
import { IconButton } from './IconButton'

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
  /** Draw a back arrow above the content; for screens on top of the tabs. */
  back?: boolean
  onRefresh?: () => void
  refreshing?: boolean
}

export function Screen({
  children,
  scroll = true,
  center = false,
  contentStyle,
  edgeTop = false,
  back = false,
  onRefresh,
  refreshing = false,
}: ScreenProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()

  const padding: ViewStyle = {
    paddingHorizontal: GUTTER,
    paddingTop: (edgeTop || back ? insets.top : 0) + (back ? 4 : theme.spacing.lg),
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
        {back ? (
          <IconButton
            name="arrow-left"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityLabel="Geri"
            style={{
              marginLeft: -11,
              marginBottom: 8 - theme.spacing.xxl,
              alignSelf: 'flex-start',
            }}
          />
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flexGrow: 1, justifyContent: 'center' },
})
