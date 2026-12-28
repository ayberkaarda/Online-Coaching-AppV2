// Bottom sheet. Slides over a dimmed ground, closes on the scrim, the X, the back button and
// Escape. The Modal stays mounted until the exit has finished; reduced motion skips the slide.

import { useEffect, useState, type ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { duration, easing } from '../../lib/motion'
import { useTheme } from '../../lib/theme'
import { motionDuration, useReducedMotion } from '../../lib/useReducedMotion'
import { IconButton } from './IconButton'
import { Heading } from './Text'

interface SheetProps {
  visible: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const reducedMotion = useReducedMotion()
  const [mounted, setMounted] = useState(visible)
  const progress = useSharedValue(0)

  useEffect(() => {
    if (visible) setMounted(true)
    const ms = motionDuration(duration.base, reducedMotion)
    progress.value = withTiming(
      visible ? 1 : 0,
      { duration: ms, easing: easing.decelerate },
      (finished) => {
        if (finished && !visible) runOnJS(setMounted)(false)
      }
    )
  }, [visible, reducedMotion, progress])

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }))
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height }],
  }))

  if (!mounted) return null

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
            style={styles.scrim}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              maxHeight: height * 0.88,
              backgroundColor: theme.colors.surfaceRaised,
              borderTopLeftRadius: theme.radius.panel * 2,
              borderTopRightRadius: theme.radius.panel * 2,
              borderTopWidth: 1,
              borderColor: theme.colors.border,
            },
            panelStyle,
          ]}
        >
          <View style={styles.header}>
            <Heading variant="displayMd" style={{ flex: 1 }}>
              {title}
            </Heading>
            <IconButton name="x" onPress={onClose} accessibilityLabel="Kapat" />
          </View>
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: insets.bottom + theme.spacing.xl,
              gap: theme.spacing.lg,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  // Warm scrim from the dark ground, not pure black.
  scrim: { flex: 1, backgroundColor: 'rgba(22,22,21,0.45)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 9,
    paddingVertical: 8,
  },
})
