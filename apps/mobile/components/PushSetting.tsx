// Notification switch in the settings, and the one-time question at the moment it is useful:
// in the chat and after a form was sent. Both draw nothing while push is not configured.

import { useState } from 'react'
import { Linking, View } from 'react-native'

import { useTheme } from '../lib/theme'
import { usePush } from '../lib/push/usePush'
import { Body, Button } from './ui'

const TEXT = {
  ask: 'Koçun yazınca ya da formuna bakınca haber verelim.',
  off: 'Kapalı. Yeni mesajları uygulamayı açınca görürsün.',
  on: 'Açık. Bildirimde mesajın metni görünmez.',
  blocked: 'Telefonun ayarlarında kapalı. Oradan açabilirsin.',
} as const

export function PushSetting() {
  const { status, pending, enable, disable } = usePush()
  if (status === 'unavailable') return null

  const action = {
    ask: { title: 'Bildirimleri aç', run: enable },
    off: { title: 'Bildirimleri aç', run: enable },
    on: { title: 'Bildirimleri kapat', run: disable },
    blocked: { title: 'Ayarları aç', run: () => void Linking.openSettings() },
  }[status]

  return (
    <View style={{ gap: 8 }}>
      <Body variant="bodyStrong">Bildirimler</Body>
      <Body variant="bodySm" color="textSecondary">
        {TEXT[status]}
      </Body>
      <Button
        title={action.title}
        variant="secondary"
        pending={pending}
        onPress={action.run}
        style={{ alignSelf: 'flex-start', marginTop: 4 }}
      />
    </View>
  )
}

/** Not asked again in this run of the app once it was put off; the settings keep the switch. */
let postponed = false

export function PushPrompt({ text }: { text: string }) {
  const theme = useTheme()
  const { status, pending, enable } = usePush()
  const [hidden, setHidden] = useState(postponed)
  if (status !== 'ask' || hidden) return null

  return (
    <View
      style={{
        padding: theme.spacing.lg,
        gap: theme.spacing.sm,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.surfaceSunken,
      }}
    >
      <Body>{text}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
        <Button title="Bildirimleri aç" variant="ghost" pending={pending} onPress={enable} />
        <Button
          title="Şimdi değil"
          variant="ghost"
          onPress={() => {
            postponed = true
            setHidden(true)
          }}
        />
      </View>
    </View>
  )
}
