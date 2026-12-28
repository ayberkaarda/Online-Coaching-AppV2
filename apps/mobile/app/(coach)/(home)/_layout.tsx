import { useCoachQueue } from '@repo/api-client'
import { Tabs } from 'expo-router'

import { tabOptions, useTabBarOptions } from '../../../components/tabBar'

// The coach's two tabs: what waits, and everyone.
export default function CoachHomeLayout() {
  const waiting = useCoachQueue().data?.length ?? 0
  return (
    <Tabs screenOptions={useTabBarOptions()}>
      <Tabs.Screen
        name="index"
        options={tabOptions('Sıra', 'inbox', { count: waiting, label: 'iş bekliyor' })}
      />
      <Tabs.Screen name="clients" options={tabOptions('Danışanlar', 'users')} />
    </Tabs>
  )
}
