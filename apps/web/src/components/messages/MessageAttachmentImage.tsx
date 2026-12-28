'use client'

import { Download, ImageOff } from 'lucide-react'
import type { JSX } from 'react'

import { useMessageAttachmentDownloadUrl, useMessageAttachmentUrl } from '@repo/api-client'

/**
 * Bir mesaj ekinin imzalı görüntüleme adresini çözer ve gösterir.
 *
 * Ayrı bileşen olmasının nedeni React Hook kuralı: `useMessageAttachmentUrl`
 * her mesaj için ayrı çağrılmalı, bu da `.map()` gövdesinde DOĞRUDAN
 * çağrılamaz (koşullu/döngüsel hook çağrısı yasak). Bucket PRIVATE olduğu için
 * `getPublicUrl` yerine imzalı adres kullanılır (I-4).
 *
 * ###########################################################################
 * # B-008 — İKİ ADRES, İKİ İŞ                                                #
 * #   `<img src>`  -> `useMessageAttachmentUrl`         (inline; download YOK)#
 * #   "İndir" bağı -> `useMessageAttachmentDownloadUrl` (?download= ->        #
 * #                    `Content-Disposition: attachment`)                     #
 * #                                                                          #
 * # Kullanıcının dosyaya GİTTİĞİ tek yer indirme bağlantısıdır ve o bağlantı  #
 * # artık tarayıcıya "bu bir indirmedir" der. Görsel gösterimi bozmamak için  #
 * # `<img>` adresi DEĞİŞMEDİ. İndirme imzası, görsel gerçekten görünür        #
 * # olduğunda üretilir — görünmeyen bir ek için ikinci bir imza istenmez.     #
 * ###########################################################################
 */
export function MessageAttachmentImage({
  path,
  senderLabel,
}: {
  path: string
  senderLabel: string
}): JSX.Element {
  const { data: url, isLoading } = useMessageAttachmentUrl(path)
  const { data: downloadUrl } = useMessageAttachmentDownloadUrl(path, Boolean(url))

  if (isLoading) {
    return (
      <div
        className="flex h-40 w-48 items-center justify-center rounded-card bg-surface"
        aria-hidden="true"
      >
        <span className="h-6 w-6 animate-pulse rounded-full bg-border" />
      </div>
    )
  }

  if (!url) {
    return (
      <div className="flex h-24 w-48 flex-col items-center justify-center gap-1 rounded-card bg-surface text-fg-muted">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
        <span className="text-xs">Fotoğraf yüklenemedi</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      {/* eslint-disable-next-line @next/next/no-img-element -- imzalı adres kısa ömürlü (TTL 3600 sn), next/image önbelleği bu süreyle çakışır. */}
      <img
        src={url}
        alt={`${senderLabel} tarafından gönderilen fotoğraf`}
        className="max-h-64 w-full max-w-[220px] rounded-card object-cover"
      />
      {downloadUrl && (
        <a
          href={downloadUrl}
          // `rel` sızıntı kapatır; `download` özniteliği YALNIZCA bir ipucudur —
          // gerçek zorlama sunucudan gelen `Content-Disposition: attachment`tır
          // (imzalı adresteki `?download=`), B-008'in kapanış koşulu budur.
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs underline underline-offset-2 opacity-80 hover:opacity-100"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          İndir
        </a>
      )}
    </div>
  )
}
