// Sent forms, newest first: photos, weight with the change to the form before it, the note
// and the coach's reply.

import type { FormCheckWithUrls } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'

import { formatNumber, formatWeightChange, shortDate } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { Body, Button, Heading, Mono } from '../ui'
import { PosePhoto } from './PosePhoto'

const PAGE = 6

export function formWeightText(form: FormCheckWithUrls, before?: FormCheckWithUrls): string {
  const weight = `${formatNumber(form.current_weight, 1)} kg`
  return before
    ? `${weight}, ${formatWeightChange(form.current_weight - before.current_weight)}`
    : weight
}

export function FormPhotos({ form }: { form: FormCheckWithUrls }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <PosePhoto url={form.frontPoseSignedUrl} label="Ön" />
      {/* An empty column keeps the front photo the same size on every form. */}
      {form.back_pose_path ? (
        <PosePhoto url={form.backPoseSignedUrl} label="Arka" />
      ) : (
        <View style={{ flex: 1 }} />
      )}
    </View>
  )
}

interface FormHistoryProps {
  forms: FormCheckWithUrls[]
  viewer: 'client' | 'coach'
}

export function FormHistory({ forms, viewer }: FormHistoryProps) {
  const theme = useTheme()
  const [visible, setVisible] = useState(PAGE)

  return (
    <View style={{ gap: 28 }}>
      {forms.slice(0, visible).map((form, index) => (
        <View key={form.id} style={{ gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              columnGap: 12,
            }}
          >
            <Heading variant="displaySm">{shortDate(new Date(form.created_at))}</Heading>
            <Mono variant="monoSm" color="textSecondary">
              {formWeightText(form, forms[index + 1])}
            </Mono>
          </View>
          <FormPhotos form={form} />
          {form.notes ? (
            <Body variant="bodySm" color="textSecondary">
              {form.notes}
            </Body>
          ) : null}
          {form.coach_feedback ? (
            <View
              style={{
                gap: 2,
                padding: theme.spacing.lg,
                borderRadius: theme.radius.card,
                backgroundColor: theme.colors.surfaceSunken,
              }}
            >
              <Body variant="caption" color="textSecondary">
                {viewer === 'coach' ? 'Yanıtın' : 'Koçunun yanıtı'}
              </Body>
              <Body>{form.coach_feedback}</Body>
            </View>
          ) : (
            <Body variant="bodySm" color="textSecondary">
              {form.status === 'pending' ? 'Yanıt bekliyor' : 'İncelendi, yazılı yanıt yok'}
            </Body>
          )}
        </View>
      ))}
      {forms.length > visible ? (
        <Button
          title="Daha eski formlar"
          variant="secondary"
          onPress={() => setVisible((count) => count + PAGE)}
        />
      ) : null}
    </View>
  )
}
