// Settings: who is signed in, notifications, sign out.

import { View } from 'react-native'

import { PushSetting } from './PushSetting'
import { SignOutButton } from './SignOutButton'
import { Body, Sheet } from './ui'

interface SettingsSheetProps {
  visible: boolean
  onClose: () => void
  userName?: string
  role?: 'client' | 'coach'
}

export function SettingsSheet({ visible, onClose, userName, role = 'client' }: SettingsSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Ayarlar">
      {userName ? (
        <View style={{ gap: 2 }}>
          <Body variant="bodyStrong">{userName}</Body>
          <Body variant="bodySm" color="textSecondary">
            {role === 'coach' ? 'Koç hesabı' : 'Danışan hesabı'}
          </Body>
        </View>
      ) : null}
      <PushSetting />
      <SignOutButton />
    </Sheet>
  )
}
