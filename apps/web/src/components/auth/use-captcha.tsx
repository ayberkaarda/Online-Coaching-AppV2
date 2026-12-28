'use client'

import { useTheme } from 'next-themes'
import type { JSX } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Notice } from '@/components/ui'
import { clientEnv } from '@/env'
import { loadTurnstile } from '@/lib/turnstile'

type CaptchaState =
  { status: 'waiting' } | { status: 'solved'; token: string } | { status: 'failed' }

const WAITING: CaptchaState = { status: 'waiting' }

export interface Captcha {
  /** To be sent with the request. Missing while the captcha is off, waiting or failed. */
  token: string | undefined
  /**
   * The form may be sent. Also true when the widget failed: only the auth server decides
   * whether a token is needed, and a blocked script must not lock people out while it is not.
   */
  ready: boolean
  failed: boolean
  /** A token is valid once. Call this after every request that carried one. */
  renew: () => void
  /** What to put in the form, or `null` when no site key is configured. */
  widget: JSX.Element | null
}

/** The captcha of the signed-out forms. Without `NEXT_PUBLIC_TURNSTILE_SITE_KEY` it does nothing. */
export function useCaptcha(): Captcha {
  const siteKey = clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const [state, setState] = useState<CaptchaState>(WAITING)
  const [round, setRound] = useState(0)

  const renew = useCallback(() => {
    setState(WAITING)
    setRound((current) => current + 1)
  }, [])

  if (!siteKey) return { token: undefined, ready: true, failed: false, renew, widget: null }

  return {
    token: state.status === 'solved' ? state.token : undefined,
    ready: state.status !== 'waiting',
    failed: state.status === 'failed',
    renew,
    widget: (
      <div className="space-y-3">
        <TurnstileWidget key={round} siteKey={siteKey} onChange={setState} />
        {state.status === 'failed' ? (
          <Notice tone="error">
            Güvenlik doğrulaması yüklenemedi. Reklam engelleyicin varsa bu sayfa için kapatıp
            sayfayı yenile.
          </Notice>
        ) : null}
      </div>
    ),
  }
}

function isNarrow(element: HTMLElement): boolean {
  return element.clientWidth > 0 && element.clientWidth < 300
}

function TurnstileWidget({
  siteKey,
  onChange,
}: {
  siteKey: string
  onChange: (state: CaptchaState) => void
}): JSX.Element {
  const container = useRef<HTMLDivElement>(null)
  const { resolvedTheme } = useTheme()
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light'

  useEffect(() => {
    let active = true
    let remove: (() => void) | undefined
    const report = (state: CaptchaState): void => {
      if (active) onChange(state)
    }

    // A new theme draws a new widget, and the token of the old one goes with it.
    report(WAITING)
    loadTurnstile()
      .then((turnstile) => {
        if (!active || !container.current) return
        const id = turnstile.render(container.current, {
          sitekey: siteKey,
          theme,
          language: 'tr',
          // The wide form needs 300 px; a small phone has less.
          size: isNarrow(container.current) ? 'compact' : 'flexible',
          callback: (token) => report({ status: 'solved', token }),
          'expired-callback': () => report(WAITING),
          'error-callback': () => {
            report({ status: 'failed' })
            return true
          },
          'unsupported-callback': () => report({ status: 'failed' }),
        })
        if (id === undefined) report({ status: 'failed' })
        else remove = () => turnstile.remove(id)
      })
      .catch(() => report({ status: 'failed' }))

    return () => {
      active = false
      remove?.()
    }
  }, [siteKey, theme, onChange])

  // The height of the widget, so the button below does not move when it appears.
  return <div ref={container} className="min-h-[65px] w-full" />
}
