// Placeholder with the shape of the content that is coming. It keeps the layout still while
// data loads; with reduced motion it does not pulse.

import { useEffect } from 'react'
import { View, type DimensionValue } from 'react-native'
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { duration, easing } from '../../lib/motion'
import { useTheme } from '../../lib/theme'
import { useReducedMotion } from '../../lib/useReducedMotion'

interface SkeletonProps {
  width?: DimensionValue
  height: number
}

export function Skeleton({ width = '100%', height }: SkeletonProps) {
  const theme = useTheme()
  const reducedMotion = useReducedMotion()
  const pulse = useSharedValue(1)

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(pulse)
      pulse.value = 1
      return
    }
    pulse.value = withRepeat(
      withTiming(0.55, { duration: duration.pulse / 2, easing: easing.standard }),
      -1,
      true
    )
    return () => cancelAnimation(pulse)
  }, [reducedMotion, pulse])

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }))

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: theme.radius.sm,
          backgroundColor: theme.colors.surfaceSunken,
        },
        animated,
      ]}
    />
  )
}

/** Loading state of a row list. `label` is what a screen reader says. */
export function SkeletonRows({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14 }}>
          <Skeleton width={24} height={24} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width={index % 2 === 0 ? '55%' : '40%'} height={18} />
            <Skeleton width={index % 2 === 0 ? '80%' : '65%'} height={14} />
          </View>
        </View>
      ))}
    </View>
  )
}
