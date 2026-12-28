'use client'

import { ImageOff, Trash2 } from 'lucide-react'
import type { JSX } from 'react'

import {
  PROGRESS_PHOTO_ANGLES,
  PROGRESS_PHOTO_ANGLE_LABELS,
  useDeleteProgressPhoto,
  type ProgressPhotoWithUrl,
} from '@repo/api-client'

import { describePhoto } from '@/components/progress/photo-text'
import { formatDayMonth } from '@/lib/format'

/** Every photo under its angle, newest first. */
export function PhotoGallery({
  clientId,
  photos,
  readOnly,
}: {
  clientId: string
  photos: readonly ProgressPhotoWithUrl[]
  readOnly: boolean
}): JSX.Element {
  const deletePhoto = useDeleteProgressPhoto()

  return (
    <div className="space-y-6">
      {PROGRESS_PHOTO_ANGLES.map((angle) => {
        const shots = photos.filter((photo) => photo.angle === angle)
        if (shots.length === 0) return null
        return (
          <section key={angle} className="space-y-2">
            <h3 className="text-base font-bold text-fg">{PROGRESS_PHOTO_ANGLE_LABELS[angle]}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
              {shots.map((photo) => (
                <li
                  key={photo.id}
                  role="group"
                  aria-label={describePhoto(photo)}
                  className="max-w-44"
                >
                  <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-card bg-surface-sunken">
                    {photo.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived address
                      <img
                        src={photo.signedUrl}
                        alt={describePhoto(photo)}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageOff aria-hidden="true" className="h-6 w-6 text-fg-muted" />
                    )}
                  </div>
                  <div className="flex min-h-11 items-center justify-between text-sm text-fg-muted">
                    {formatDayMonth(photo.taken_on)}
                    {readOnly ? null : (
                      <button
                        type="button"
                        onClick={() =>
                          deletePhoto.mutate({
                            photoId: photo.id,
                            clientId,
                            photoPath: photo.photo_path,
                          })
                        }
                        disabled={deletePhoto.isPending}
                        aria-label={`${describePhoto(photo)} fotoğrafını sil`}
                        className="-mr-3 flex h-11 w-11 items-center justify-center rounded-control text-fg-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 aria-hidden="true" className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
