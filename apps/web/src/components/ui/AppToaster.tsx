'use client'

// Short messages after an action, in the app's own type and colours. Sonner's defaults bring a
// system font and pastel fills, and stay light in the dark theme.

import { useTheme } from 'next-themes'
import type { CSSProperties, JSX } from 'react'
import { Toaster } from 'sonner'

const SURFACE = {
  '--normal-bg': 'rgb(var(--color-surface-raised))',
  '--normal-border': 'rgb(var(--color-border-control))',
  '--normal-text': 'rgb(var(--color-fg))',
  '--border-radius': '6px',
  fontFamily: 'inherit',
} as CSSProperties

export function AppToaster(): JSX.Element {
  const { resolvedTheme } = useTheme()
  return (
    <Toaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="top-right"
      closeButton
      containerAriaLabel="Bildirim mesajları"
      style={SURFACE}
      mobileOffset={{ top: 'max(1rem, env(safe-area-inset-top))' }}
      toastOptions={{
        closeButtonAriaLabel: 'Mesajı kapat',
        classNames: {
          toast: 'text-base! shadow-none!',
          title: 'font-bold! leading-snug!',
          description: 'text-fg-muted!',
          error: 'border-danger! [&_[data-icon]]:text-danger',
          success: '[&_[data-icon]]:text-success',
          // The visible cross stays small, the place to press does not.
          closeButton: 'after:absolute after:-inset-3 after:content-[""]',
        },
      }}
    />
  )
}
