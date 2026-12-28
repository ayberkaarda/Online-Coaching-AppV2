// Rest countdown, edge to edge. It is computed from the end time, so it is still right after
// the phone was locked. The fill is what is left.

import { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { countdown } from '../../lib/format'
import { haptic } from '../../lib/motion'
import { useTheme } from '../../lib/theme'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { Body, Button, Mono } from '../ui'

interface RestBarProps {
  rest: { startedAt: number; endsAt: number }
  onExtend: () => void
  onSkip: () => void
}

export function RestBar({ rest, onExtend, onSkip }: RestBarProps) {
  const theme = useTheme()
  const reducedMotion = useReducedMotion()
  const [now, setNow] = useState(() => Date.now())
  const left = Math.max(0, rest.endsAt - now)
  const over = left === 0
  const fill = useSharedValue(1)

  useEffect(() => {
    if (over) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [over, rest.endsAt])

  useEffect(() => {
    const remaining = Math.max(0, rest.endsAt - Date.now())
    fill.value = remaining / Math.max(1, rest.endsAt - rest.startedAt)
    if (!reducedMotion) {
      fill.value = withTiming(0, { duration: remaining, easing: Easing.linear })
    }
    return () => cancelAnimation(fill)
  }, [rest.startedAt, rest.endsAt, reducedMotion, fill])

  useEffect(() => {
    if (reducedMotion) fill.value = left / Math.max(1, rest.endsAt - rest.startedAt)
  }, [left, reducedMotion, rest.startedAt, rest.endsAt, fill])

  useEffect(() => {
    if (!over) return
    haptic.success()
    AccessibilityInfo.announceForAccessibility('Dinlenme bitti')
  }, [over])

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }))

  return (
    <View
      style={[styles.bar, { backgroundColor: theme.colors.surfaceSunken }]}
      accessibilityLabel={over ? 'Dinlenme bitti' : `Dinlenme, ${countdown(left / 1000)} kaldı`}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { right: undefined, backgroundColor: theme.colors.accentSoft },
          fillStyle,
        ]}
      />
      <View style={styles.text}>
        <Body>{over ? 'Dinlenme bitti' : 'Dinlenme'}</Body>
        {over ? null : (
          <Mono
            variant="monoLg"
            maxFontSizeMultiplier={1.2}
            style={{ fontSize: 24, lineHeight: 30 }}
          >
            {countdown(left / 1000)}
          </Mono>
        )}
      </View>
      {over ? null : (
        <Button
          title="+30 sn"
          variant="ghost"
          onPress={onExtend}
          accessibilityLabel="Dinlenmeye 30 saniye ekle"
        />
      )}
      <Button
        title={over ? 'Kapat' : 'Atla'}
        variant="ghost"
        onPress={onSkip}
        accessibilityLabel={over ? 'Dinlenme çubuğunu kapat' : 'Dinlenmeyi atla'}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  text: { flex: 1, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
})
