import { useCoachQueue, useProfile } from '@repo/api-client'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { MessageThread } from '../../../components/chat/MessageThread'
import { ApprovalReview } from '../../../components/coach/ApprovalReview'
import { ClientSummary } from '../../../components/coach/ClientSummary'
import { CoachFormCheckReview } from '../../../components/coach/CoachFormCheckReview'
import {
  ChipGroup,
  ErrorState,
  GUTTER,
  Heading,
  IconButton,
  Skeleton,
  type ChipOption,
} from '../../../components/ui'
import type { ClientSection } from '../../../lib/queue'
import { useTheme } from '../../../lib/theme'
import { useCurrentUserId } from '../../../lib/useCurrentUserId'

const SECTIONS: readonly ClientSection[] = ['summary', 'message', 'form', 'approval']

// One client: summary, chat, forms and a program that waits for approval. Opened from the
// queue it starts at the part that answers the work.
export default function ClientScreen() {
  const params = useLocalSearchParams<{
    id: string
    section?: string
    approval?: string
  }>()
  // Another client or another piece of work starts clean, also when the route is reused.
  return (
    <Client
      key={`${params.id}:${params.section}:${params.approval}`}
      clientId={params.id}
      start={params.section}
      approvalId={params.approval}
    />
  )
}

interface ClientProps {
  clientId: string
  start?: string
  approvalId?: string
}

function Client({ clientId, start, approvalId }: ClientProps) {
  const theme = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const userId = useCurrentUserId()
  const profile = useProfile(clientId)
  const queue = useCoachQueue()
  const [section, setSection] = useState<ClientSection>(
    SECTIONS.find((item) => item === start) ?? 'summary'
  )
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const waiting = (kind: string) =>
    (queue.data ?? []).filter((item) => item.clientId === clientId && item.kind === kind)
  const forms = waiting('form').length
  const messages = waiting('message')[0]?.itemCount ?? 0
  const approvals = waiting('approval').length

  const options: ChipOption<ClientSection>[] = [
    { value: 'summary', label: 'Özet' },
    { value: 'message', label: messages > 0 ? `Mesaj ${messages}` : 'Mesaj' },
    { value: 'form', label: forms > 0 ? `Form ${forms}` : 'Form' },
    // Only when there is one: programs are managed on the web.
    ...(approvals > 0 || section === 'approval'
      ? [{ value: 'approval' as const, label: 'Onay' }]
      : []),
  ]
  const name = profile.data?.full_name

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 12, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
          <IconButton
            name="arrow-left"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityLabel="Geri"
            style={{ marginLeft: -11 }}
          />
          <View style={{ flex: 1, minWidth: 0, paddingTop: 8 }}>
            {name ? (
              <Heading variant="displayMd">{name}</Heading>
            ) : profile.isLoading ? (
              <Skeleton width={160} height={26} />
            ) : (
              <Heading variant="displayMd">Danışan</Heading>
            )}
          </View>
        </View>
        <ChipGroup label="Bölüm" options={options} value={section} onChange={setSection} fill />
      </View>

      {!clientId || !userId || profile.isError ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <ErrorState message="Danışan açılamadı" onRetry={() => void profile.refetch()} />
        </View>
      ) : section === 'message' ? (
        <MessageThread
          userId={userId}
          partnerId={clientId}
          clientId={clientId}
          empty="Henüz mesaj yok. İlk mesajı sen yaz."
          placeholder={name ? `${name.trim().split(/\s+/)[0]} için mesaj` : 'Mesaj yaz'}
          bottomInset={insets.bottom}
        />
      ) : (
        <ScrollView
          key={section}
          contentContainerStyle={{
            paddingHorizontal: GUTTER,
            paddingTop: 12,
            paddingBottom: insets.bottom + 32,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {section === 'summary' ? (
            <ClientSummary clientId={clientId} />
          ) : section === 'form' ? (
            <CoachFormCheckReview
              clientId={clientId}
              drafts={drafts}
              onDraft={(formId, text) => setDrafts((current) => ({ ...current, [formId]: text }))}
            />
          ) : (
            <ApprovalReview clientId={clientId} approvalId={approvalId} />
          )}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  )
}
