// New form check: front photo and weight are required, back photo and a note are optional.
// Everything stays on the screen when sending fails, so a retry is one tap.

import {
  abandonFormSubmission,
  createFormSubmission,
  summarizeMetric,
  useProgressTrend,
  useSubmitFormCheck,
} from '@repo/api-client'
import { useSupabaseClient } from '@repo/api-client/context'
import { formCheckSchema } from '@repo/types/schemas'
import { useEffect, useState } from 'react'
import { Linking, Platform, View } from 'react-native'

import { formatNumber, parseDecimal } from '../../lib/format'
import {
  recoverFormPhoto,
  takeFormPhoto,
  type FormPhoto,
  type PhotoResult,
  type PhotoSource,
} from '../../lib/formPhoto'
import { useTheme } from '../../lib/theme'
import { Body, Button, Icon, Input, Sheet } from '../ui'
import { PhotoSlot } from './PhotoSlot'

type Pose = 'front' | 'back'

const POSES: { pose: Pose; label: string; hint: string }[] = [
  { pose: 'front', label: 'Ön', hint: 'Gerekli' },
  { pose: 'back', label: 'Arka', hint: 'İsteğe bağlı' },
]

interface NewFormProps {
  clientId: string
  onSent: () => void
}

export function NewForm({ clientId, onSent }: NewFormProps) {
  const theme = useTheme()
  const trend = useProgressTrend(clientId, 90)
  const submit = useSubmitFormCheck()
  const supabase = useSupabaseClient()
  // One per form on the screen, so every retry sends the same form.
  const [submission] = useState(createFormSubmission)
  const [photos, setPhotos] = useState<Record<Pose, FormPhoto | null>>({ front: null, back: null })
  const [picking, setPicking] = useState<Pose | null>(null)
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')
  const [weightError, setWeightError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [denied, setDenied] = useState(false)

  const last = trend.data ? summarizeMetric(trend.data, 'weight_kg').last : null

  useEffect(() => {
    if (Platform.OS !== 'android') return
    recoverFormPhoto()
      .then((result) => {
        if (result.status !== 'ready') return
        const { photo } = result
        setPhotos((current) =>
          current.front ? { ...current, back: photo } : { ...current, front: photo }
        )
      })
      .catch(() => undefined)
  }, [])

  // Leaving without sending: photos of a failed attempt do not stay on the server.
  useEffect(() => {
    submission.abandoned = false
    return () => void abandonFormSubmission(supabase, submission).catch(() => undefined)
  }, [submission, supabase])

  async function pick(source: PhotoSource) {
    const pose = picking
    setPicking(null)
    if (!pose) return
    setPhotoError(null)
    let result: PhotoResult
    try {
      result = await takeFormPhoto(source)
    } catch {
      setPhotoError('Fotoğraf alınamadı. Yeniden dene ya da galeriden seç.')
      return
    }
    if (result.status === 'ready') {
      const { photo } = result
      setDenied(false)
      setPhotos((current) => ({ ...current, [pose]: photo }))
    } else if (result.status === 'denied') {
      setDenied(true)
    }
  }

  function send() {
    const parsed = formCheckSchema.safeParse({
      weight: parseDecimal(weight) ?? Number.NaN,
      notes: notes.trim() || undefined,
    })
    const invalidWeight = parsed.error?.issues.find((issue) => issue.path[0] === 'weight')
    setWeightError(weight.trim() === '' ? 'Bugünkü kilonu yaz.' : (invalidWeight?.message ?? null))
    setPhotoError(photos.front ? null : 'Önden bir fotoğraf ekle.')
    if (!parsed.success || !photos.front) return
    submit.mutate(
      {
        submission,
        clientId,
        currentWeight: parsed.data.weight,
        frontFile: photos.front.image,
        backFile: photos.back?.image,
        notes: parsed.data.notes,
      },
      { onSuccess: onSent }
    )
  }

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 12 }}>
        <Body variant="bodySm" color="textSecondary">
          Her hafta aynı yerde, aynı ışıkta ve tüm vücudun kadrajdayken çek. Fotoğrafları yalnızca
          sen ve koçun görür.
        </Body>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          {POSES.map(({ pose, label, hint }) => (
            <PhotoSlot
              key={pose}
              label={label}
              hint={hint}
              photo={photos[pose]}
              disabled={submit.isPending}
              onPick={() => setPicking(pose)}
              onRemove={() => setPhotos((current) => ({ ...current, [pose]: null }))}
            />
          ))}
        </View>
        {photoError ? (
          <Body variant="bodySm" color="danger" accessibilityRole="alert">
            {photoError}
          </Body>
        ) : null}
        {denied ? (
          <View
            accessibilityRole="alert"
            style={{
              gap: 8,
              padding: theme.spacing.lg,
              borderRadius: theme.radius.card,
              backgroundColor: theme.colors.surfaceSunken,
            }}
          >
            <Body variant="bodyStrong">Kamera izni kapalı</Body>
            <Body variant="bodySm" color="textSecondary">
              Telefonun ayarlarından açabilir ya da galeriden bir fotoğraf seçebilirsin.
            </Body>
            <Button
              title="Ayarları aç"
              variant="ghost"
              onPress={() => void Linking.openSettings()}
              style={{ alignSelf: 'flex-start' }}
            />
          </View>
        ) : null}
      </View>

      <Input
        label="Bugünkü kilon"
        placeholder={last ? `Son ölçüm ${formatNumber(last.value, 1)}` : 'Örn. 72,5'}
        suffix="kg"
        keyboardType="decimal-pad"
        value={weight}
        onChangeText={(text) => {
          setWeight(text)
          setWeightError(null)
        }}
        editable={!submit.isPending}
        error={weightError}
        mono
      />
      <Input
        label="Koçuna not (isteğe bağlı)"
        placeholder="Bu hafta nasıldı?"
        value={notes}
        onChangeText={setNotes}
        maxLength={500}
        multiline
        style={{ minHeight: 88, textAlignVertical: 'top' }}
        editable={!submit.isPending}
      />

      <View style={{ gap: 10 }}>
        {submit.isPending ? (
          <Body
            variant="bodySm"
            color="textSecondary"
            accessibilityLiveRegion="polite"
            style={{ textAlign: 'center' }}
          >
            Fotoğraflar yükleniyor. Bu ekrandan ayrılma.
          </Body>
        ) : null}
        {submit.isError ? (
          <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="cloud-upload" size={20} color={theme.colors.danger} />
            <Body variant="bodySm" style={{ flex: 1 }}>
              Form gitmedi. Fotoğrafların burada duruyor, bağlantın gelince yeniden dene.
            </Body>
          </View>
        ) : null}
        <Button
          title={submit.isError ? 'Yeniden dene' : 'Formu gönder'}
          size="lg"
          pending={submit.isPending}
          onPress={send}
        />
      </View>

      <Sheet
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === 'back' ? 'Arka fotoğraf' : 'Ön fotoğraf'}
      >
        <View style={{ gap: 10 }}>
          <Button title="Fotoğraf çek" icon="camera" onPress={() => void pick('camera')} />
          <Button
            title="Galeriden seç"
            icon="image"
            variant="secondary"
            onPress={() => void pick('library')}
          />
        </View>
      </Sheet>
    </View>
  )
}
