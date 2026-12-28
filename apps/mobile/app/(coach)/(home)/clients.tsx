import { useCoachQueue, useLastCheckins, useProfiles } from '@repo/api-client'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { FlatList, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ClientAvatar } from '../../../components/coach/ClientAvatar'
import { CoachSettingsButton } from '../../../components/coach/CoachSettingsButton'
import {
  Badge,
  Body,
  EmptyState,
  ErrorState,
  GUTTER,
  Icon,
  Input,
  PressableScale,
  ScreenTitle,
  SkeletonRows,
} from '../../../components/ui'
import { shortDate } from '../../../lib/format'
import { useTheme } from '../../../lib/theme'
import { useRefresh } from '../../../lib/useRefresh'

const SEARCH_FROM = 8
const searchKey = (text: string): string => text.trim().toLocaleLowerCase('tr-TR')

// Every client, by name. Read only; managing accounts stays on the web (ADR-0028).
export default function ClientsScreen() {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const profiles = useProfiles()
  const queue = useCoachQueue()
  const lastForms = useLastCheckins()
  const { refreshing, onRefresh } = useRefresh()
  const [search, setSearch] = useState('')

  const clients = (profiles.data ?? [])
    .filter((profile) => profile.role === 'client')
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'tr'))
  const visible = clients.filter((client) =>
    searchKey(client.full_name).includes(searchKey(search))
  )

  return (
    <FlatList
      data={visible}
      keyExtractor={(client) => client.id}
      style={{ backgroundColor: theme.colors.bg }}
      contentContainerStyle={{
        paddingHorizontal: GUTTER,
        paddingTop: insets.top + theme.spacing.lg,
        paddingBottom: theme.spacing.xxl,
      }}
      keyboardShouldPersistTaps="handled"
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListHeaderComponent={
        <View style={{ gap: 16, paddingBottom: 12 }}>
          <ScreenTitle title="Danışanlar" action={<CoachSettingsButton />} />
          {clients.length >= SEARCH_FROM ? (
            <Input
              placeholder="İsimle ara"
              accessibilityLabel="Danışan ara"
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              returnKeyType="search"
            />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        profiles.isLoading ? (
          <SkeletonRows rows={7} label="Danışanlar yükleniyor" />
        ) : profiles.isError ? (
          <ErrorState message="Danışanlar yüklenemedi" onRetry={() => void profiles.refetch()} />
        ) : clients.length === 0 ? (
          <EmptyState
            title="Henüz danışanın yok"
            description="Danışan hesaplarını web uygulamasından açarsın."
          />
        ) : (
          <Body color="textSecondary">Bu isimde danışan yok.</Body>
        )
      }
      renderItem={({ item: client }) => {
        const count = (queue.data ?? []).filter((item) => item.clientId === client.id).length
        const lastForm = lastForms.data?.[client.id]
        const detail = lastForm ? `Son form ${shortDate(new Date(lastForm))}` : 'Form göndermedi'
        return (
          <PressableScale
            onPress={() => router.push({ pathname: '/client/[id]', params: { id: client.id } })}
            accessibilityRole="button"
            accessibilityLabel={[
              client.full_name,
              client.is_active ? null : 'pasif',
              detail,
              count > 0 ? `${count} iş bekliyor` : null,
            ]
              .filter((part) => part)
              .join(', ')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }}
          >
            <ClientAvatar name={client.full_name} url={client.avatarSignedUrl} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Body variant="bodyStrong">{client.full_name}</Body>
              <Body variant="bodySm" color="textSecondary">
                {detail}
              </Body>
            </View>
            {client.is_active ? null : <Badge label="Pasif" tone="neutral" />}
            {count > 0 ? <Badge label={`${count} iş`} tone="accent" /> : null}
            <Icon name="chevron-right" size={20} color={theme.colors.textPrimary} />
          </PressableScale>
        )
      }}
    />
  )
}
