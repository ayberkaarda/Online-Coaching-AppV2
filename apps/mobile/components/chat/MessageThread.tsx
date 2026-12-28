// The conversation, shared by the client's chat tab and the coach's client page. The list is
// inverted: it opens at the newest message and stays there when the keyboard or a new message
// arrives. A message that could not be sent goes back into the field.

import {
  useMarkConversationRead,
  useMessageAttachmentUrl,
  useMessages,
  useSendMessage,
} from '@repo/api-client'
import type { Message } from '@repo/types'
import { useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState, type ReactElement } from 'react'
import { FlatList, Image, View } from 'react-native'

import { clock, daysBetween, relativeDay } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { Body, ErrorState, Icon, Input, PressableScale, Skeleton } from '../ui'

interface MessageThreadProps {
  userId: string
  partnerId: string
  /** The client side of the conversation, whoever is looking. */
  clientId: string
  empty: string
  placeholder: string
  /** Shown above the newest message, e.g. the notification question. */
  footer?: ReactElement | null
  bottomInset?: number
}

function Attachment({ path }: { path: string }) {
  const theme = useTheme()
  const { data: url, isLoading, isError } = useMessageAttachmentUrl(path)
  const size = { width: 208, height: 208, borderRadius: theme.radius.sm }
  if (isLoading) return <Skeleton width={size.width} height={size.height} />
  if (isError || !url) return <Body variant="caption">Fotoğraf açılamadı</Body>
  return (
    <Image source={{ uri: url }} style={size} resizeMode="cover" accessibilityLabel="Fotoğraf" />
  )
}

function Bubble({ message, mine }: { message: Message; mine: boolean }) {
  const theme = useTheme()
  const time = clock(new Date(message.created_at))
  const sending = message.id.startsWith('optimistic-')

  if (message.kind === 'system') {
    return (
      <Body
        variant="caption"
        color="textSecondary"
        style={{ textAlign: 'center', paddingVertical: 6, paddingHorizontal: 24 }}
      >
        {message.message}
      </Body>
    )
  }

  return (
    <View
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: '84%',
        gap: 4,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: theme.radius.card,
        backgroundColor: mine ? theme.colors.brandSurface : theme.colors.surfaceSunken,
      }}
    >
      {message.attachment_path ? <Attachment path={message.attachment_path} /> : null}
      <Body color={mine ? 'brandContrast' : 'textPrimary'} selectable>
        {message.message}
      </Body>
      <Body
        variant="caption"
        color={mine ? 'brandContrast' : 'textSecondary'}
        style={{ alignSelf: 'flex-end' }}
      >
        {sending ? 'Gönderiliyor' : mine && message.read_at ? `${time}, okundu` : time}
      </Body>
    </View>
  )
}

export function MessageThread({
  userId,
  partnerId,
  clientId,
  empty,
  placeholder,
  footer = null,
  bottomInset = 0,
}: MessageThreadProps) {
  const theme = useTheme()
  const messages = useMessages(userId, partnerId)
  const send = useSendMessage()
  const { mutate: markRead } = useMarkConversationRead(clientId)
  const [draft, setDraft] = useState('')

  const newestFirst = useMemo(() => [...(messages.data ?? [])].reverse(), [messages.data])
  const hasUnread = newestFirst.some((item) => item.receiver_id === userId && !item.read_at)

  // Read means seen: on focus, and when a message arrives while the thread is open.
  useFocusEffect(
    useCallback(() => {
      if (hasUnread) markRead()
    }, [hasUnread, markRead])
  )

  const text = draft.trim()

  function submit() {
    if (!text) return
    setDraft('')
    send.mutate(
      { senderId: userId, receiverId: partnerId, clientId, message: text },
      { onError: () => setDraft((current) => (current.trim() === '' ? text : current)) }
    )
  }

  return (
    <View style={{ flex: 1 }}>
      {messages.isLoading ? (
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 12, padding: 20 }}>
          <Skeleton width="62%" height={64} />
          <View style={{ alignItems: 'flex-end' }}>
            <Skeleton width="48%" height={44} />
          </View>
          <Skeleton width="74%" height={88} />
        </View>
      ) : messages.isError ? (
        <View style={{ flex: 1, padding: 20 }}>
          <ErrorState message="Mesajlar yüklenemedi" onRetry={() => void messages.refetch()} />
        </View>
      ) : newestFirst.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'flex-end', padding: 20, gap: 16 }}>
          <Body color="textSecondary">{empty}</Body>
          {footer}
        </View>
      ) : (
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : undefined}
          renderItem={({ item, index }) => {
            const date = new Date(item.created_at)
            const older = newestFirst[index + 1]
            const newDay = !older || daysBetween(new Date(older.created_at), date) !== 0
            return (
              <View style={{ paddingTop: newDay ? 0 : 8 }}>
                {newDay ? (
                  <Body
                    variant="caption"
                    color="textSecondary"
                    style={{ textAlign: 'center', paddingTop: 20, paddingBottom: 8 }}
                  >
                    {relativeDay(date)}
                  </Body>
                ) : null}
                <Bubble message={item} mine={item.sender_id === userId} />
              </View>
            )
          }}
        />
      )}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 8,
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 10 + bottomInset,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
        }}
      >
        <Input
          containerStyle={{ flex: 1, minWidth: 0 }}
          placeholder={placeholder}
          accessibilityLabel="Mesaj"
          value={draft}
          onChangeText={setDraft}
          multiline
          style={{ maxHeight: 130 }}
        />
        <PressableScale
          withHaptic
          onPress={submit}
          disabled={!text}
          accessibilityRole="button"
          accessibilityLabel="Gönder"
          accessibilityState={{ disabled: !text }}
          style={{
            width: 50,
            height: 50,
            flexShrink: 0,
            borderRadius: theme.radius.control,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: text ? theme.colors.brandSurface : theme.colors.surfaceSunken,
          }}
        >
          <Icon
            name="send"
            size={20}
            color={text ? theme.colors.brandContrast : theme.colors.textSecondary}
          />
        </PressableScale>
      </View>
    </View>
  )
}
