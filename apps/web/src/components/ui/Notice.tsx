import { CircleAlert, CircleCheck } from 'lucide-react'
import type { JSX, ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** One sentence about how an action ended. Errors interrupt a screen reader, results do not. */
export function Notice({
  tone,
  children,
  className,
}: {
  tone: 'error' | 'success'
  children: ReactNode
  className?: string
}): JSX.Element {
  const Icon = tone === 'error' ? CircleAlert : CircleCheck
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-control border px-3 py-2.5 text-base text-fg',
        tone === 'error' ? 'border-danger' : 'border-success',
        className
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn('mt-0.5 h-5 w-5 shrink-0', tone === 'error' ? 'text-danger' : 'text-success')}
      />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
