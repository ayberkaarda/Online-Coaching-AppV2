'use client'

// The sign-in captcha for the mobile app, which opens this page in a WebView. The widget only
// works on a real web address, and this way the site key lives in one place: turning the captcha
// on needs no new mobile build. The contract is in `apps/mobile/lib/captcha.ts`.

import type { JSX } from 'react'
import { useEffect } from 'react'

import { useCaptcha } from '@/components/auth/use-captcha'
import { Notice } from '@/components/ui'

declare global {
  interface Window {
    /** Added by the WebView of the mobile app. */
    ReactNativeWebView?: { postMessage: (message: string) => void }
  }
}

export default function CaptchaPage(): JSX.Element {
  const { token, failed, widget } = useCaptcha()

  useEffect(() => {
    if (token) window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'captcha', token }))
  }, [token])

  return (
    <main id="main-content" className="mx-auto w-full max-w-sm py-4">
      <h1 className="sr-only">Güvenlik doğrulaması</h1>
      {widget ?? <Notice tone="error">Güvenlik doğrulaması şu an kullanılamıyor.</Notice>}
      {token && !failed ? (
        <p role="status" className="sr-only">
          Doğrulama tamamlandı.
        </p>
      ) : null}
    </main>
  )
}
