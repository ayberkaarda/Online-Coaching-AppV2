import { useFormChecks } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'

import { FormHistory } from '../components/form/FormHistory'
import { NewForm } from '../components/form/NewForm'
import { PushPrompt } from '../components/PushSetting'
import {
  Body,
  Button,
  ErrorState,
  Heading,
  Icon,
  Screen,
  SectionHeader,
  SkeletonRows,
} from '../components/ui'
import { useTheme } from '../lib/theme'
import { useCurrentUserId } from '../lib/useCurrentUserId'
import { useRefresh } from '../lib/useRefresh'

// Form check: send photos and weight, read the coach's replies.
export default function FormCheckScreen() {
  const theme = useTheme()
  const userId = useCurrentUserId()
  const forms = useFormChecks(userId)
  const { refreshing, onRefresh } = useRefresh()
  const [sent, setSent] = useState(false)

  if (!userId) return null

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 32 }}>
      {sent ? (
        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="check" size={24} color={theme.colors.success} style={{ marginTop: 5 }} />
            <View style={{ flex: 1, gap: 4 }}>
              <Heading variant="displayLg">Formun koçunda</Heading>
              <Body color="textSecondary">Bakınca yanıtı burada görürsün.</Body>
            </View>
          </View>
          <PushPrompt text="Koçun yanıtlayınca haber verelim mi?" />
          <Button title="Yeni form" variant="secondary" onPress={() => setSent(false)} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Heading variant="displayLg">Yeni form</Heading>
          <NewForm clientId={userId} onSent={() => setSent(true)} />
        </View>
      )}

      <View style={{ gap: 16 }}>
        <SectionHeader title="Geçmiş" />
        {forms.isLoading ? (
          <SkeletonRows rows={2} label="Formlar yükleniyor" />
        ) : forms.isError ? (
          <ErrorState message="Formlar yüklenemedi" onRetry={() => void forms.refetch()} />
        ) : (forms.data ?? []).length === 0 ? (
          <Body color="textSecondary">İlk formundan sonra koçunun yanıtları burada birikir.</Body>
        ) : (
          <FormHistory forms={forms.data ?? []} viewer="client" />
        )}
      </View>
    </Screen>
  )
}
