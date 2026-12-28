// Kök layout: global sağlayıcılar (React Query, tema, toast), skip link, yazı tipi
// ve genel <html>/<body> iskeleti.

import { Atkinson_Hyperlegible_Next } from 'next/font/google'
import { headers } from 'next/headers'
import { connection } from 'next/server'

import type { Metadata, Viewport } from 'next'
import type { JSX, ReactNode } from 'react'

import { Providers } from '@/app/providers'
import { CoachFrame } from '@/components/shell/CoachFrame'
import { tokens } from '@/design/tokens'
import { clientEnv } from '@/env'

import './globals.css'

/**
 * One family for headings, text and data (ADR-0033). `latin-ext` is required: the Turkish
 * letters İ ı Ş ş Ğ ğ live there. The variable cut ships every weight in one file per subset.
 */
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-sans',
})

const description = 'Sıradaki hazır. Koçluğun işi tek listede.'

export const metadata: Metadata = {
  // Share image URLs must be absolute; the image itself is `opengraph-image.png` next to this file.
  metadataBase: new URL(clientEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: 'Sarmal',
    template: '%s | Sarmal',
  },
  description,
  applicationName: 'Sarmal',
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: 'Sarmal',
    title: 'Sarmal',
    description,
  },
  twitter: { card: 'summary_large_image', title: 'Sarmal', description },
}

export const viewport: Viewport = {
  // Same as the page ground (`bg`), so the browser bar does not show a seam.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: tokens.light.bg },
    { media: '(prefers-color-scheme: dark)', color: tokens.dark.bg },
  ],
  width: 'device-width',
  initialScale: 1,
  // Without this every env(safe-area-inset-*) is 0 and the phone bar sits on the home indicator.
  viewportFit: 'cover',
}

// A-14 (borç B-007) — NONCE TABANLI CSP DİNAMİK RENDER ZORUNLU KILAR.
//
// Nonce yalnızca SUNUCUDA render edilen sayfalara uygulanabilir: build zamanında üretilmiş
// statik HTML'in bootstrap script'inde nonce olmaz ve `script-src 'self' 'nonce-<n>'` onu
// bloklar — sonuç beyaz ekrandır (kaynak:
// node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md, "Static vs Dynamic
// Rendering with CSP": "When you use nonces in your CSP, all pages must be dynamically
// rendered"). Bu geçişten önce `/`, `/login`, `/profile`, `/users` ve `/_not-found` statik (○)
// üretiliyordu.
//
// NEDEN SAYFA BAŞINA DEĞİL DE KÖK LAYOUT'TA: dört sayfanın dördü de `'use client'`. Next 16
// route segment config'ini (`export const dynamic = 'force-dynamic'`) bir istemci bileşeni
// dosyasından SESSİZCE YOK SAYAR — denendi, build route tablosunda dört sayfa da `○` kaldı
// (yalnızca sunucu bileşeni olan `not-found.tsx` `ƒ`ye döndü). Dokümanın önerdiği
// `await connection()` ise yalnızca sunucu bileşenlerinde çalışır; bu ağaçtaki tek sunucu
// bileşeni kök layout'tur ve her rotanın parçasıdır — burada beklemek tüm ağacı dinamikleştirir.
//
// Bedeli ADR-0022 Karar 5'te kabul edildi: bu sayfalar zaten auth-gated, veriyi TanStack Query
// ile istemcide çeken kabuklar; build'de anlamlı içerik prerender edilmiyordu, ISR/CDN kenar
// önbelleği ve PPR hâlihazırda kullanılmıyordu.
export default async function RootLayout({
  children,
}: {
  children: ReactNode
}): Promise<JSX.Element> {
  // Gelen isteği bekle — bu segment (dolayısıyla tüm rota) artık istek anında render edilir.
  await connection()

  // A-14: `next-themes` tema-flash önleyici bir INLINE `<script>` render ediyor. `script-src`
  // artık `'unsafe-inline'` içermediği için o script nonce almazsa BLOKLANIR (her sayfada bir
  // CSP ihlali + karanlık modda FOUC). Nonce'u `src/proxy.ts` üretip `x-nonce` İSTEK başlığına
  // yazıyor; Next aynı nonce'u istek başlığındaki CSP'den ayrıştırıp kendi script'lerine zaten
  // uyguluyor, burada okunan değer onunla AYNI olandır. Proxy'nin çalışmadığı bir yol olursa
  // `undefined` iner ve `next-themes` nonce'suz (bugünkü) davranışına düşer.
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    <html lang="tr" suppressHydrationWarning className={atkinson.variable}>
      {/* Zemin ve metin semantik token'lardan gelir; `dark:` varyantı GEREKMEZ —
          token'ın kendisi temaya göre değişir. */}
      <body className="min-h-screen bg-canvas font-sans text-fg antialiased transition-colors duration-base ease-standard selection:bg-accent/25">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:m-3 focus:rounded-control focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-fg"
        >
          İçeriğe geç
        </a>
        <Providers nonce={nonce}>
          <CoachFrame>{children}</CoachFrame>
        </Providers>
      </body>
    </html>
  )
}
