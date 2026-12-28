import type { JSX, ReactNode } from 'react'

/** One settings topic: what it is on the left, the controls on the right. */
export function AccountSection({
  headingId,
  title,
  description,
  children,
}: {
  headingId: string
  title: string
  description?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-x-10 gap-y-4 border-t border-border py-7 lg:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id={headingId} className="text-lg font-bold text-fg">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-prose text-base text-fg-muted">{description}</p>
        ) : null}
      </div>
      <div className="max-w-xl min-w-0">{children}</div>
    </section>
  )
}
