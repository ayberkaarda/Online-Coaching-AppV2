import type { JSX, ReactNode } from 'react'

/** Title of a section with an optional control on the right. */
export function PageHeading({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}): JSX.Element {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className="text-31 font-extrabold text-fg">{title}</h1>
      {children}
    </header>
  )
}
