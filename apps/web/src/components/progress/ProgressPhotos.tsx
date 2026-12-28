'use client'

// Progress photos by angle, with a before/after comparison. Loads its own data. With
// `readOnly` (the coach) there is no control to add or delete: the database refuses it as well.
//
// The photos live in a private bucket. A photo without a signed address shows an icon instead
// of a broken picture.

import type { JSX } from 'react'

import { useProgressPhotos } from '@repo/api-client'

import { PhotoCompare } from '@/components/progress/PhotoCompare'
import { PhotoGallery } from '@/components/progress/PhotoGallery'
import { PhotoUpload } from '@/components/progress/PhotoUpload'
import { QueryState, SkeletonCard } from '@/components/ui'

export interface ProgressPhotosProps {
  clientId: string
  readOnly: boolean
}

export function ProgressPhotos({ clientId, readOnly }: ProgressPhotosProps): JSX.Element {
  const { data: photos = [], isLoading, isError, error, refetch } = useProgressPhotos(clientId)

  return (
    <div className="space-y-8">
      {readOnly ? null : <PhotoUpload clientId={clientId} />}
      <QueryState
        isLoading={isLoading}
        isError={isError}
        error={error}
        isEmpty={photos.length === 0}
        skeleton={<SkeletonCard />}
        emptyMessage="Henüz ilerleme fotoğrafı yok."
        onRetry={() => void refetch()}
      >
        <div className="grid items-start gap-x-12 gap-y-10 @3xl:grid-cols-[22rem_minmax(0,1fr)]">
          <PhotoCompare photos={photos} />
          <PhotoGallery clientId={clientId} photos={photos} readOnly={readOnly} />
        </div>
      </QueryState>
    </div>
  )
}
