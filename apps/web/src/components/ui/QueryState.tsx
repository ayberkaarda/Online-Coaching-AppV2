'use client'

// The four states of a query (loading, failed, empty, ready) in one place.

import type { ReactNode } from 'react'

import { describeError } from '@repo/api-client/error-text'

import { EmptyState } from './EmptyState'
import { SkeletonCard } from './Skeleton'
import { buttonOutline } from './controls'

export interface QueryStateProps {
  isLoading: boolean
  isError: boolean
  error?: unknown
  isEmpty?: boolean
  skeleton?: ReactNode
  emptyMessage?: string
  onRetry?: () => void
  children: ReactNode
}

export function QueryState({
  isLoading,
  isError,
  error,
  isEmpty = false,
  skeleton,
  emptyMessage,
  onRetry,
  children,
}: QueryStateProps): ReactNode {
  if (isLoading) return skeleton ?? <SkeletonCard />

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control bg-surface-sunken p-4"
      >
        <p className="min-w-0 flex-1 basis-56 text-base text-fg">
          <strong className="font-bold">Bilgiler yüklenemedi.</strong> {describeError(error)}
        </p>
        {onRetry ? (
          <button type="button" onClick={onRetry} className={buttonOutline}>
            Yeniden dene
          </button>
        ) : null}
      </div>
    )
  }

  if (isEmpty) {
    return <EmptyState title={emptyMessage ?? 'Kayıt bulunamadı.'} />
  }

  return children
}
