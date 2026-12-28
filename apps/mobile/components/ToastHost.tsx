// Draws the current toast under the status bar, clear of the tab bar and of the set screen's
// controls. It enters and leaves over the same edge.

import { useEffect } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { duration } from '../lib/motion'
import { useTheme } from '../lib/theme'
import { dismissToast, TOAST_MS, useToast } from '../lib/toast'
import { useReducedMotion } from '../lib/useReducedMotion'
import { Body, Icon, PressableScale } from './ui'

export function ToastHost() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const reducedMotion = useReducedMotion()
  const toast = useToast()

  useEffect(() => {
    if (!toast) return
    AccessibilityInfo.announceForAccessibility(toast.message)
    const timer = setTimeout(() => dismissToast(toast.id), TOAST_MS[toast.tone])
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <View
      style={{
        position: 'absolute',
        top: insets.top + 8,
        left: 12,
        right: 12,
        pointerEvents: 'box-none',
      }}
      accessibilityLiveRegion="polite"
    >
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={reducedMotion ? undefined : FadeInUp.duration(duration.base)}
          exiting={reducedMotion ? undefined : FadeOutUp.duration(duration.fast)}
        >
          <PressableScale
            onPress={() => dismissToast(toast.id)}
            accessibilityRole="button"
            accessibilityLabel={`${toast.message}. Kapat`}
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 12,
              minHeight: 48,
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderRadius: theme.radius.card,
              backgroundColor: theme.colors.textPrimary,
            }}
          >
            <Icon
              name={toast.tone === 'error' ? 'x' : toast.tone === 'success' ? 'check' : 'info'}
              size={20}
              color={theme.colors.bg}
              style={{ marginTop: 2 }}
            />
            <Body color="bg" style={{ flex: 1 }}>
              {toast.message}
            </Body>
          </PressableScale>
        </Animated.View>
      ) : null}
    </View>
  )
}
