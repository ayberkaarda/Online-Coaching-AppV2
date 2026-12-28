// One pose of the new form: empty it asks for a photo, filled it shows the preview with
// "Yeniden çek" and remove.

import { Image, StyleSheet, View } from 'react-native'

import type { FormPhoto } from '../../lib/formPhoto'
import { useTheme } from '../../lib/theme'
import { Body, Button, Icon, IconButton, PressableScale } from '../ui'

interface PhotoSlotProps {
  label: string
  hint: string
  photo: FormPhoto | null
  disabled: boolean
  onPick: () => void
  onRemove: () => void
}

export function PhotoSlot({ label, hint, photo, disabled, onPick, onRemove }: PhotoSlotProps) {
  const theme = useTheme()
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <PressableScale
        onPress={onPick}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={
          photo ? `${label} fotoğrafı hazır. Değiştir` : `${label} fotoğrafı ekle, ${hint}`
        }
        style={{
          aspectRatio: 3 / 4,
          borderRadius: theme.radius.card,
          borderWidth: 1,
          borderColor: photo ? theme.colors.border : theme.colors.borderControl,
          backgroundColor: theme.colors.surfaceSunken,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: 12,
        }}
      >
        {photo ? (
          <Image source={{ uri: photo.uri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <>
            <Icon name="camera" size={26} color={theme.colors.textPrimary} />
            <Body variant="bodyStrong">{label}</Body>
            <Body variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
              {hint}
            </Body>
          </>
        )}
      </PressableScale>
      {photo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <Button
              title="Yeniden çek"
              variant="ghost"
              disabled={disabled}
              onPress={onPick}
              accessibilityLabel={`${label} fotoğrafını yeniden çek`}
            />
          </View>
          <IconButton
            name="trash-2"
            size={20}
            disabled={disabled}
            onPress={onRemove}
            accessibilityLabel={`${label} fotoğrafını kaldır`}
          />
        </View>
      ) : null}
    </View>
  )
}
