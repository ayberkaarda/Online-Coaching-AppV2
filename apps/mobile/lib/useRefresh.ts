// Tabs stay mounted, so a screen the client returns to would show what it loaded last time.
// This refetches what went stale when the screen gets focus, and drives pull to refresh.

import { useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

export function useRefresh() {
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)

  useFocusEffect(
    useCallback(() => {
      void queryClient.refetchQueries({ type: 'active', stale: true })
    }, [queryClient])
  )

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void queryClient.refetchQueries({ type: 'active' }).finally(() => setRefreshing(false))
  }, [queryClient])

  return { refreshing, onRefresh }
}
