import type { JSX, ReactNode } from 'react'

import { SarmalLogo } from '@/components/brand/SarmalMark'
import { ThemeToggle } from '@/components/ThemeToggle'

/** The queue drawn as bars: the next one stands out, the others wait behind it. */
function QueueMark(): JSX.Element {
  return (
    <div aria-hidden="true" className="flex flex-col items-end gap-4">
      <span className="h-8 w-1/3 bg-current/30" />
      <span className="h-8 w-1/2 bg-current/30" />
      <span className="h-16 w-3/4 bg-current" />
      <span className="h-8 w-2/5 bg-current/30" />
      <span className="h-8 w-1/4 bg-current/30" />
    </div>
  )
}

/** Shared page of the signed out screens: the brand on the left, one form on the right. */
export function AuthFrame({
  title,
  intro,
  children,
}: {
  title: string
  intro?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-2">
      <div className="hidden flex-col justify-between overflow-hidden bg-brand py-12 pl-12 text-brand-fg lg:flex dark:bg-surface-sunken dark:text-accent">
        <SarmalLogo fontSize={31} className="text-current" />
        <QueueMark />
        <p className="text-31 leading-tight font-extrabold">Sıradaki hazır.</p>
      </div>

      <div className="flex flex-col px-4 pt-4 pb-10 sm:px-8">
        <div className="flex min-h-11 items-center justify-between lg:justify-end">
          <SarmalLogo fontSize={25} className="text-accent lg:hidden" />
          <ThemeToggle />
        </div>
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-sm flex-1 flex-col pt-14 sm:justify-center sm:pt-0"
        >
          <h1 className="text-31 leading-tight font-extrabold text-fg">{title}</h1>
          {intro ? <p className="mt-2 text-base text-fg-muted">{intro}</p> : null}
          <div className="mt-7">{children}</div>
        </main>
      </div>
    </div>
  )
}
