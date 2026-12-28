import type { JSX } from 'react'

import { Skeleton } from '@/components/ui'

/** Between two pages: a title and some rows, where the next page puts them. */
export default function Loading(): JSX.Element {
  return (
    <div role="status" className="w-full max-w-4xl space-y-4 px-4 py-7 md:px-8 md:py-10">
      <span className="sr-only">Yükleniyor</span>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  )
}
