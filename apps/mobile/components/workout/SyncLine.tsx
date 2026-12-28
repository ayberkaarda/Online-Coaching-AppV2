// Under the table: what has not reached the server yet, and undo. Tapping the pending text
// tries again. It appears only when something waits longer than a normal request takes, so it
// does not blink on every set.

import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { requestFlush, usePendingSyncCount } from '../../lib/sync/syncStore'
import { useTheme } from '../../lib/theme'
import { Body, Button, Icon, PressableScale } from '../ui'

const SHOW_AFTER_MS = 1500

interface SyncLineProps {
  onUndo?: () => void
}

export function SyncLine({ onUndo }: SyncLineProps) {
  const theme = useTheme()
  const pending = usePendingSyncCount()
  const waiting = pending > 0
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(waiting), waiting ? SHOW_AFTER_MS : 0)
    return () => clearTimeout(timer)
  }, [waiting])

  const showPending = visible && waiting
  if (!showPending && !onUndo) return null

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      {showPending ? (
        <PressableScale
          onPress={requestFlush}
          accessibilityRole="button"
          accessibilityLabel={`${pending} kayıt eşitlenmeyi bekliyor. Şimdi dene`}
          style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <Icon name="cloud-upload" size={18} color={theme.colors.textSecondary} />
          <Body variant="bodySm" color="textSecondary" style={{ flex: 1 }}>
            {`${pending} kayıt eşitlenmeyi bekliyor`}
          </Body>
        </PressableScale>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {onUndo ? <Button title="Son seti geri al" variant="ghost" onPress={onUndo} /> : null}
    </View>
  )
}
