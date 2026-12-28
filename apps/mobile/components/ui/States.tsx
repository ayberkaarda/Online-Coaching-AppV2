// Loading, error and empty states. An error keeps its place in the page, says what to do and
// offers the retry; an empty state says what will appear here.

import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'

import { useTheme } from '../../lib/theme'
import { Button } from './Button'
import { Icon } from './Icon'
import { SarmalMark } from './SarmalMark'
import { Body, Heading } from './Text'

/** Full-screen spinner for the gate; lists use `SkeletonRows`. */
export function LoadingState({ label = 'Yükleniyor' }: { label?: string }) {
  const theme = useTheme()
  return (
    <View
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <ActivityIndicator size="large" color={theme.colors.accent} />
    </View>
  )
}

interface ErrorStateProps {
  message?: string
  detail?: string
  onRetry?: () => void
}

export function ErrorState({
  message = 'Bu bölüm yüklenemedi',
  detail = 'Bağlantını kontrol et, sonra yeniden dene.',
  onRetry,
}: ErrorStateProps) {
  const theme = useTheme()
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: 'row', gap: 14, paddingVertical: theme.spacing.md }}
    >
      <View style={{ width: 24, paddingTop: 1, alignItems: 'center' }}>
        <Icon name="cloud-upload" size={22} color={theme.colors.danger} />
      </View>
      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        <Body variant="bodyStrong">{message}</Body>
        <Body variant="bodySm" color="textSecondary">
          {detail}
        </Body>
        {onRetry ? (
          <Button
            title="Yeniden dene"
            variant="secondary"
            onPress={onRetry}
            style={{ alignSelf: 'flex-start', marginTop: theme.spacing.sm }}
          />
        ) : null}
      </View>
    </View>
  )
}

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  const theme = useTheme()
  return (
    <View
      style={{
        alignItems: 'flex-start',
        gap: theme.spacing.sm,
        borderColor: theme.colors.border,
        borderWidth: 1,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.surface,
        padding: theme.spacing.xl,
      }}
    >
      <SarmalMark size={36} thin color="textSecondary" />
      <Heading variant="displayMd" style={{ marginTop: theme.spacing.xs }}>
        {title}
      </Heading>
      {description ? (
        <Body variant="bodySm" color="textSecondary">
          {description}
        </Body>
      ) : null}
      {action ? <View style={{ marginTop: theme.spacing.sm }}>{action}</View> : null}
    </View>
  )
}
