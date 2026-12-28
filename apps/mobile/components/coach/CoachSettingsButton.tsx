import { useProfile } from '@repo/api-client'
import { useState } from 'react'

import { useCurrentUserId } from '../../lib/useCurrentUserId'
import { SettingsSheet } from '../SettingsSheet'
import { IconButton } from '../ui'

export function CoachSettingsButton() {
  const [open, setOpen] = useState(false)
  const profile = useProfile(useCurrentUserId())
  return (
    <>
      <IconButton name="settings" onPress={() => setOpen(true)} accessibilityLabel="Ayarlar" />
      <SettingsSheet
        visible={open}
        onClose={() => setOpen(false)}
        userName={profile.data?.full_name}
        role="coach"
      />
    </>
  )
}
