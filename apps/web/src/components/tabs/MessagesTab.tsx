'use client'

// Koç <-> danışan birebir sohbeti. Geçmiş, realtime abonelik, presence, okundu
// tespiti ve optimistic gönderim tamamen `@repo/api-client` içindeki hook'lar tarafından
// yönetilir. Bu bileşen yalnızca sunum + kullanıcı etkileşimidir (AC-2.4:
// doğrudan Supabase sorgu çağrısı bu dosyada YOKTUR — hepsi `@repo/api-client/hooks/useMessages`
// içinde).

import { CheckCheck, Paperclip, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, JSX } from 'react'
import { toast } from 'sonner'

import { MessageList } from '@/components/messages/MessageList'
import { recordActivityEvent } from '@/lib/activity/emit'
import { QueryState, SkeletonText, buttonPrimary, field } from '@/components/ui'
import { cn } from '@/lib/utils'
import {
  resolveConversationClientId,
  useCoachId,
  useMarkConversationRead,
  useMessages,
  usePresence,
  useSendMessage,
  useUnreadCount,
} from '@repo/api-client'
import { UploadValidationError, assertValidImageFile } from '@repo/api-client/upload-validation'
import type { UserRole } from '@repo/types'

export interface MessagesTabProps {
  targetId: string | undefined
  currentUserId: string | undefined
  userRole: UserRole | null | undefined
  /** `fill` takes the height of its container instead of drawing its own box. */
  layout?: 'card' | 'fill'
}

export default function MessagesTab({
  targetId,
  currentUserId,
  userRole,
  layout = 'card',
}: MessagesTabProps): JSX.Element {
  const [newMessage, setNewMessage] = useState('')
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<string | null>(null)
  const messageListRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  // The last message that did not go out. Sending the same thing again uses the same id, so a
  // lost answer never leaves it in the chat twice.
  const failedRef = useRef<{ id: string; text: string; file: File | undefined } | null>(null)

  const coachIdQuery = useCoachId()
  const coachId = coachIdQuery.data
  const chatPartnerId = userRole === 'coach' ? targetId : (coachId ?? undefined)
  // Until the partner is known the list is not empty, it is unknown, and nothing can be sent.
  const isFindingPartner = !chatPartnerId && (!currentUserId || coachIdQuery.isLoading)
  const clientId = resolveConversationClientId(currentUserId, chatPartnerId, coachId)

  const { data, isLoading, isError, error, refetch } = useMessages(currentUserId, chatPartnerId)
  const sendMessage = useSendMessage()
  const markConversationRead = useMarkConversationRead(clientId)
  const { data: unreadCount = 0 } = useUnreadCount(clientId)
  const { isOnline } = usePresence(currentUserId)

  // The client's messages count as read when they are seen. For the coach an unread message
  // is open work: it stays open until it is answered or explicitly marked as read.
  const marksReadOnView = userRole !== 'coach'

  const messages = data ?? []
  const isTargetOnline = chatPartnerId ? isOnline(chatPartnerId) : false

  // Keep the newest message in view. Only the list scrolls, never the page around it.
  useEffect(() => {
    const list = messageListRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages.length])

  // ---------------------------------------------------------------------------
  // "Okundu" tespiti (§4.4: "karşı taraf mesajı görüntüleyince read_at").
  //
  // KARAR: ne "sekme açıldı -> hepsi okundu" (görüntülenmemiş mesajları da
  // okunmuş sayar) ne de hiçbir tespit (rozet hiç sıfırlanmaz). Seçilen yöntem:
  // karşı taraftan gelen HENÜZ OKUNMAMIŞ her mesaj balonu kendi
  // `data-message-id`'siyle ayrı ayrı bir `IntersectionObserver`a kaydolur;
  // balon GERÇEKTEN görünür alana girdiğinde VE `document.visibilityState ===
  // 'visible'` olduğunda (tarayıcı sekmesi arka planda değil) okundu mutation'ı
  // tetiklenir. İkinci koşul olmadan "sohbet DOM'da mounted ama pencere
  // arka planda" durumu yanlışlıkla "görüldü" sayılırdı.
  //
  // Only the bubbles that were on the screen are named, so a message that arrives in between
  // or was never scrolled to stays unread. Naming one twice is harmless: the server skips
  // messages that already have a read time.
  // ---------------------------------------------------------------------------
  const observerRef = useRef<IntersectionObserver | null>(null)
  const intersectingUnreadRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const root = messageListRef.current
    if (!root || !marksReadOnView) return
    // Cleanup'ta `.current`'ı DOĞRUDAN okumak yerine sabit bir yerel referansa
    // bağlanır (`intersectingUnreadRef.current` DOM'a değil salt bir `Set`e
    // işaret etse de, react-hooks/exhaustive-deps genel kuralı budur).
    const intersecting = intersectingUnreadRef.current

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-message-id')
          if (!id) continue
          if (entry.isIntersecting) intersecting.add(id)
          else intersecting.delete(id)
        }
        if (intersecting.size > 0 && document.visibilityState === 'visible') {
          markConversationRead.mutate([...intersecting])
        }
      },
      { root, threshold: 0.6 }
    )
    observerRef.current = observer
    return () => {
      observer.disconnect()
      observerRef.current = null
      intersecting.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- markConversationRead her render'da yeni referans; yalnızca konuşma değiştiğinde gözlemci yeniden kurulmalı.
  }, [clientId, marksReadOnView])

  // Sekme arka plandayken görünür kalmış (ama tetiklenmemiş) bir balon varsa,
  // sekme tekrar öne geldiğinde yeniden dene.
  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible' && intersectingUnreadRef.current.size > 0) {
        markConversationRead.mutate([...intersectingUnreadRef.current])
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca mount/unmount'ta bağlanır; mutate referansı stabil davranışı değiştirmez.
  }, [])

  const observeUnreadBubble = useCallback((node: HTMLLIElement | null) => {
    const observer = observerRef.current
    if (!observer) return
    if (node) observer.observe(node)
  }, [])

  // ---------------------------------------------------------------------------
  // Ek seçimi: gönderim ANINA kadar beklemek yerine seçim anında doğrulanır
  // (magic-byte dahil — bkz. `@repo/api-client/upload-validation`) ki kullanıcı
  // geçersiz bir dosyayı yazıp "Gönder"e bastıktan SONRA değil, hemen öğrensin.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    return () => {
      if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl)
    }
  }, [attachmentPreviewUrl])

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = '' // aynı dosya art arda seçilebilsin diye sıfırlanır
    if (!file) return

    try {
      await assertValidImageFile(file)
    } catch (err) {
      const message = err instanceof UploadValidationError ? err.message : 'Dosya doğrulanamadı.'
      toast.error(message)
      return
    }

    if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl)
    setAttachmentFile(file)
    setAttachmentPreviewUrl(URL.createObjectURL(file))
  }

  const clearAttachment = (): void => {
    if (attachmentPreviewUrl) URL.revokeObjectURL(attachmentPreviewUrl)
    setAttachmentFile(null)
    setAttachmentPreviewUrl(null)
  }

  const handleSend = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const text = newMessage.trim()
    if (!text) return

    if (!currentUserId || !chatPartnerId) {
      toast.error('Sohbet edilecek kişi bulunamadı.')
      return
    }

    // Taken now: a message that comes in while a photo uploads has not been seen yet.
    const seenIds = messages
      .filter((message) => message.receiver_id === currentUserId && message.read_at === null)
      .map((message) => message.id)

    const file = attachmentFile ?? undefined
    const failed = failedRef.current
    const id = failed?.text === text && failed.file === file ? failed.id : crypto.randomUUID()
    failedRef.current = null
    setNewMessage('')
    clearAttachment()
    // Optimistic güncelleme ve hata toast'ı hook içinde yapılır.
    sendMessage.mutate(
      {
        id,
        senderId: currentUserId,
        receiverId: chatPartnerId,
        message: text,
        clientId,
        file,
      },
      // Faz 4.8 §7c — iyimser güncelleme geri alınabildiği için olay `mutate`
      // çağrısında DEĞİL, yalnızca `onSuccess` dalında yayınlanır.
      {
        onSuccess: () => {
          recordActivityEvent('message_sent')
          if (!marksReadOnView && seenIds.length > 0) markConversationRead.mutate(seenIds)
        },
        onError: () => {
          failedRef.current = { id, text, file }
          // Whatever was typed in the meantime is not replaced.
          setNewMessage((current) => (current.trim() === '' ? text : `${text}\n${current}`))
          if (file) {
            setAttachmentFile((current) => current ?? file)
            setAttachmentPreviewUrl((current) => current ?? URL.createObjectURL(file))
          }
        },
      }
    )
  }

  // The client's chat is a page of its own; the coach's sits inside the client page.
  const Title = userRole === 'coach' ? 'h2' : 'h1'
  const presence = (
    <div className="flex items-center gap-1.5" role="status" aria-live="polite">
      <span
        aria-hidden="true"
        className={cn(
          'h-2.5 w-2.5 rounded-full',
          isTargetOnline ? 'bg-success' : 'border border-border-control'
        )}
      />
      <span className={`text-sm ${isTargetOnline ? 'text-success' : 'text-fg-muted'}`}>
        {isTargetOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
      </span>
    </div>
  )

  return (
    <div
      className={cn(
        'flex flex-col bg-canvas',
        layout === 'card'
          ? 'h-[min(40rem,70dvh)] min-h-96 overflow-hidden rounded-panel border border-border'
          : 'h-full min-h-0'
      )}
    >
      {/* Sohbet Başlığı */}
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 border-b border-border px-4 py-2">
        <div>
          <div className="flex items-center gap-2">
            <Title className={userRole === 'coach' ? 'text-base font-bold' : 'text-20 font-bold'}>
              {userRole === 'coach'
                ? layout === 'fill'
                  ? 'Sohbet'
                  : 'Danışan ile sohbet'
                : 'Koçunla sohbet'}
            </Title>
            {unreadCount > 0 && (
              <span
                className="rounded-control bg-brand px-2 py-0.5 font-mono text-xs font-bold text-brand-fg"
                role="status"
                aria-label={`${unreadCount} okunmamış mesaj`}
              >
                {unreadCount}
              </span>
            )}
          </div>
          {userRole === 'coach' ? presence : null}
        </div>

        {!marksReadOnView && unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => markConversationRead.mutate()}
            disabled={markConversationRead.isPending}
            className="flex min-h-11 items-center gap-1.5 rounded-control px-2 text-sm font-bold text-accent hover:bg-accent-soft"
          >
            <CheckCheck aria-hidden="true" className="h-4 w-4" />
            Okundu say
          </button>
        ) : null}

        {userRole === 'coach' ? null : presence}
      </div>

      {/* Mesaj Kutusu */}
      <div
        ref={messageListRef}
        role="log"
        aria-live="polite"
        aria-label="Mesajlar"
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
      >
        <QueryState
          isLoading={isLoading || isFindingPartner}
          isError={isError}
          error={error}
          skeleton={<SkeletonText lines={4} className="pt-4" />}
          onRetry={() => void refetch()}
        >
          {messages.length === 0 ? (
            <div className="flex h-full min-h-40 items-center justify-center text-base text-fg-muted">
              Henüz mesaj yok. İlk mesajı gönder!
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={currentUserId}
              // Every received bubble is observed, not only the unread ones: the ref must keep
              // its identity when a message turns read, or the observer would hold on to it.
              onReceivedRef={marksReadOnView ? observeUnreadBubble : undefined}
            />
          )}
        </QueryState>
      </div>

      {/* Ek önizleme */}
      {attachmentPreviewUrl && (
        <div className="flex items-center gap-2 border-t border-border bg-surface-raised px-4 pt-3">
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob önizleme, next/image'a uygun değil */}
            <img
              src={attachmentPreviewUrl}
              alt="Gönderilecek fotoğraf önizlemesi"
              className="h-16 w-16 rounded-card object-cover"
            />
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Fotoğrafı kaldır"
              className="absolute -top-1.5 -right-1.5 rounded-full bg-danger p-0.5 text-accent-fg"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
          <span className="text-xs text-fg-muted">Fotoğraf eklendi</span>
        </div>
      )}

      {/* Mesaj Gönderme Formu */}
      <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-3">
        <label htmlFor="chat-message" className="sr-only">
          Mesajınız
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp,image/avif"
          onChange={(e) => void handleFileSelect(e)}
          className="sr-only"
          aria-label="Fotoğraf ekle"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Fotoğraf ekle"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-fg-muted hover:bg-surface-sunken hover:text-fg"
        >
          <Paperclip className="h-5 w-5" aria-hidden="true" />
        </button>
        <input
          id="chat-message"
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Mesajınızı yazın..."
          className={cn(field, 'min-w-0 flex-1')}
        />
        <button
          type="submit"
          disabled={!newMessage.trim() || sendMessage.isPending || isFindingPartner}
          className={buttonPrimary}
        >
          Gönder
        </button>
      </form>
    </div>
  )
}
