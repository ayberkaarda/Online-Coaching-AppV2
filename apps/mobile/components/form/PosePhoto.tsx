// A form photo at a fixed 3:4 ratio, so nothing moves when it arrives. Tapping it opens the
// photo full screen; a photo that cannot be loaded says so.

import { useState } from 'react'
import { Image, Modal, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '../../lib/theme'
import { Body, IconButton, PressableScale } from '../ui'

interface PosePhotoProps {
  url: string | null
  label: string
}

export function PosePhoto({ url, label }: PosePhotoProps) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const frame = {
    aspectRatio: 3 / 4,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surfaceSunken,
    overflow: 'hidden' as const,
  }

  return (
    <View style={{ flex: 1, gap: 6 }}>
      {url && !failed ? (
        <PressableScale
          onPress={() => setOpen(true)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${label} fotoğrafı. Büyüt`}
          style={frame}
        >
          <Image
            source={{ uri: url }}
            onError={() => setFailed(true)}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
          />
        </PressableScale>
      ) : (
        <View style={[frame, { alignItems: 'center', justifyContent: 'center', padding: 12 }]}>
          <Body variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
            Fotoğraf açılamadı
          </Body>
        </View>
      )}
      <Body variant="caption" color="textSecondary">
        {label}
      </Body>

      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20 }}>
            <Body variant="bodyStrong" style={{ flex: 1 }}>
              {label}
            </Body>
            <IconButton
              name="x"
              onPress={() => setOpen(false)}
              accessibilityLabel="Kapat"
              style={{ marginRight: 9 }}
            />
          </View>
          {url ? (
            <Image
              source={{ uri: url }}
              resizeMode="contain"
              accessibilityLabel={`${label} fotoğrafı`}
              style={{ flex: 1, marginBottom: insets.bottom }}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  )
}
