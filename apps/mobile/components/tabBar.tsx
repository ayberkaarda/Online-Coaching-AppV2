// Tab bar shared by the client and the coach. Every tab draws its own large title, so the
// navigator header is off.

import type { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { Text, useWindowDimensions, type ColorValue } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { fontFamily, useTheme } from '../lib/theme'
import { Icon, type IconName } from './ui'

const BAR_HEIGHT = 60

type ScreenOptions = ComponentProps<typeof Tabs>['screenOptions']
type TabOptions = ComponentProps<typeof Tabs.Screen>['options']

function TabLabel({
  title,
  color,
  focused,
}: {
  title: string
  color: ColorValue
  focused: boolean
}) {
  // Five labels on a 360 px phone: "Antrenman" only fits whole one size down.
  const narrow = useWindowDimensions().width < 380
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={narrow ? 1 : 1.15}
      style={{
        color,
        fontSize: narrow ? 12 : 13,
        lineHeight: 18,
        fontFamily: focused ? fontFamily.bodySemibold : fontFamily.bodyMedium,
      }}
    >
      {title}
    </Text>
  )
}

export function useTabBarOptions(): ScreenOptions {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return {
    headerShown: false,
    sceneStyle: { backgroundColor: theme.colors.bg },
    tabBarActiveTintColor: theme.colors.accent,
    tabBarInactiveTintColor: theme.colors.textSecondary,
    tabBarHideOnKeyboard: true,
    tabBarItemStyle: { paddingHorizontal: 0 },
    tabBarStyle: {
      height: BAR_HEIGHT + insets.bottom,
      paddingTop: 4,
      backgroundColor: theme.colors.bg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      elevation: 0,
    },
    tabBarBadgeStyle: {
      backgroundColor: theme.colors.brandSurface,
      color: theme.colors.brandContrast,
      fontFamily: fontFamily.bodySemibold,
      fontSize: 12,
    },
  }
}

export function tabOptions(
  title: string,
  icon: IconName,
  badge?: { count: number; label: string }
): TabOptions {
  const count = badge?.count ?? 0
  return {
    title,
    tabBarIcon: ({ color }) => <Icon name={icon} size={22} color={color} />,
    tabBarLabel: ({ color, focused }) => <TabLabel title={title} color={color} focused={focused} />,
    tabBarBadge: count > 0 ? (count > 99 ? '99+' : count) : undefined,
    tabBarAccessibilityLabel: count > 0 ? `${title}, ${count} ${badge?.label ?? ''}` : title,
  }
}
