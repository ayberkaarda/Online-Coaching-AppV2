/// <reference lib="webworker" />

// Service worker. Runtime caching is an allowlist of one endpoint: workout logs, for the
// "entering sets in the gym" case. Profiles, photos and messages are personal data and are
// never cached, because they could outlive a logout on a shared device.
//
// The `offline-` prefix is a contract with `clearOfflineCaches()` in
// `packages/api-client/src/hooks/useSession.ts`, which wipes those caches on sign-out.

import { ExpirationPlugin, NetworkFirst, Serwist } from 'serwist'
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope

const WORKOUT_LOGS_URL = /^https:\/\/[^/]+\.supabase\.co\/rest\/v1\/workout_logs/i

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: WORKOUT_LOGS_URL,
      handler: new NetworkFirst({
        cacheName: 'offline-workout-data',
        plugins: [new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 7 * 24 * 60 * 60 })],
      }),
    },
  ],
})

serwist.addEventListeners()
