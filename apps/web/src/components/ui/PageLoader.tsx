import type { JSX } from 'react'

import { SarmalMark } from '@/components/brand/SarmalMark'

/** Shown while the session and the role are being checked. */
export function PageLoader(): JSX.Element {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas"
    >
      <SarmalMark size={40} className="text-accent" />
      <span className="text-sm font-bold text-fg-muted">Yükleniyor</span>
    </div>
  )
}
