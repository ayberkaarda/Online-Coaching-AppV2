import type { JSX, ReactNode } from 'react'

import { SarmalMark } from '@/components/brand/SarmalMark'

/** A page that only says one thing: not found, failed, no access. */
export function MessagePage({
  title,
  children,
  actions,
  alert = false,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
  alert?: boolean
}): JSX.Element {
  return (
    <div
      role={alert ? 'alert' : undefined}
      className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col justify-center px-4 py-12"
    >
      <SarmalMark size={36} className="text-accent" />
      <h1 className="mt-6 text-31 leading-tight font-extrabold text-fg">{title}</h1>
      <div className="mt-2 space-y-3 text-base text-fg-muted">{children}</div>
      {actions ? <div className="mt-7 flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  )
}
