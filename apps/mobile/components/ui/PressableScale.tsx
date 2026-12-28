// Pressable that shrinks slightly while it is held, so a tap answers on touch-down and not on
// release. With reduced motion only the opacity changes.

import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { duration, easing, haptic, PRESS_SCALE } from '../../lib/motion'
import { useReducedMotion } from '../../lib/useReducedMotion'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>
  /** Light haptic on touch-down. Off by default; buttons turn it on. */
  withHaptic?: boolean
}

export function PressableScale({
  style,
  withHaptic = false,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion()
  const pressed = useSharedValue(0)
  // The animated style wins over `style`, so the opacity of a disabled control is kept here.
  const resting = StyleSheet.flatten(style)?.opacity
  const restingOpacity = typeof resting === 'number' ? resting : 1

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: reducedMotion ? 1 : 1 - pressed.value * (1 - PRESS_SCALE) }],
    opacity: restingOpacity * (1 - pressed.value * (reducedMotion ? 0.25 : 0.1)),
  }))

  return (
    <AnimatedPressable
      onPressIn={(event) => {
        if (withHaptic) haptic.light()
        pressed.value = withTiming(1, { duration: duration.fast, easing: easing.standard })
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        pressed.value = withTiming(0, { duration: duration.fast, easing: easing.standard })
        onPressOut?.(event)
      }}
      style={[style, animated]}
      {...rest}
    />
  )
}
