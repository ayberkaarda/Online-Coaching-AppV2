import { Check, ChevronRight, type LucideIcon } from 'lucide-react'
import type { JSX } from 'react'

import { SectionLink } from '@/components/client/SectionLink'

export interface TaskRowProps {
  title: string
  detail?: string
  icon: LucideIcon
  /** Left out for a finished task: there is nothing to go to. */
  href?: string
  isDone?: boolean
  progress?: { value: number; max: number }
}

export function TaskRow({
  title,
  detail,
  icon: Icon,
  href,
  isDone = false,
  progress,
}: TaskRowProps): JSX.Element {
  if (isDone) {
    return (
      <li className="flex items-center gap-4 px-3 py-3.5 text-base text-fg-muted">
        <Check aria-hidden="true" className="h-6 w-6 shrink-0 text-success" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="sr-only">Bitti: </span>
          {title}
        </span>
      </li>
    )
  }

  const content = (
    <>
      <Icon aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold [overflow-wrap:anywhere]">{title}</span>
        {detail ? (
          <span className="line-clamp-2 text-base [overflow-wrap:anywhere] whitespace-pre-line text-fg-muted">
            {detail}
          </span>
        ) : null}
        {progress ? (
          // The detail already says what is left; the bar only repeats it for the eye.
          <span
            aria-hidden="true"
            className="mt-2 block h-1.5 overflow-hidden rounded-pill bg-accent-soft"
          >
            <span
              className="block h-full w-full origin-left bg-accent"
              style={{ transform: `scaleX(${Math.min(1, progress.value / progress.max)})` }}
            />
          </span>
        ) : null}
      </span>
      {href ? <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 self-center" /> : null}
    </>
  )
  const row = 'flex items-start gap-4 rounded-control px-3 py-3.5 text-fg'
  return (
    <li>
      {href ? (
        <SectionLink
          href={href}
          className={`${row} hover:bg-surface-sunken active:bg-surface-sunken`}
        >
          {content}
        </SectionLink>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  )
}
