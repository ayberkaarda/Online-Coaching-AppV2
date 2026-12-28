import { useUnreadCount } from '@repo/api-client'
import { Tabs } from 'expo-router'

import { tabOptions, useTabBarOptions } from '../../components/tabBar'
import { useCurrentUserId } from '../../lib/useCurrentUserId'

// The five client tabs.
export default function TabsLayout() {
  const unread = useUnreadCount(useCurrentUserId()).data ?? 0

  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen name="index" options={tabOptions('Bugün', 'list-checks')} />
      <Tabs.Screen name="plan" options={tabOptions('Antrenman', 'dumbbell')} />
      <Tabs.Screen name="nutrition" options={tabOptions('Beslenme', 'utensils')} />
      <Tabs.Screen name="progress" options={tabOptions('İlerleme', 'chart-line')} />
      <Tabs.Screen
        name="chat"
        options={tabOptions('Sohbet', 'message-circle', {
          count: unread,
          label: 'okunmamış mesaj',
        })}
      />
    </Tabs>
  )
}
