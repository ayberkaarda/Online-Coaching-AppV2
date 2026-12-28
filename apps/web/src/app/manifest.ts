// PWA manifest (Next metadata route → /manifest.webmanifest). Renkler tek kaynaktan:
// zemin ve tema rengi açık tema zemini (sistem temasını izleyen `viewport.themeColor` layout'ta).
// Icons: white mark on brand blue, drawn inside the maskable safe zone.

import type { MetadataRoute } from 'next'

import { tokens } from '@/design/tokens'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sarmal',
    short_name: 'Sarmal',
    description: 'Birebir koçluk: antrenman, beslenme ve ilerleme tek yerde.',
    lang: 'tr',
    start_url: '/',
    display: 'standalone',
    background_color: tokens.light.bg,
    theme_color: tokens.light.bg,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
