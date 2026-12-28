import type { ComponentProps, JSX, ReactNode } from 'react'

import { cn } from '@/lib/utils'

import { field, fieldLabel } from './controls'

export interface TextFieldProps extends ComponentProps<'input'> {
  id: string
  label: string
  hint?: ReactNode
  error?: string
}

/** Label, field, hint and error, tied together for screen readers. */
export function TextField({
  id,
  label,
  hint,
  error,
  className,
  ...input
}: TextFieldProps): JSX.Element {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={className}>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={describedBy || undefined}
        className={cn(field, error && 'border-danger')}
        {...input}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
