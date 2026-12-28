'use client'

// Previous and current photo of one angle, side by side, each under its own date.

import { ImageOff } from 'lucide-react'
import type { JSX, ReactNode } from 'react'
import { useState } from 'react'

import { PROGRESS_PHOTO_ANGLE_LABELS, type ProgressPhotoAngle } from '@repo/api-client'

import { ChipFilter } from '@/components/ui'
import type { PosePair, PosePhoto } from '@/lib/coach/pose-pairs'
import { formatDayMonth, formatDelta, formatKg } from '@/lib/format'

export interface PoseCompareProps {
  pairs: readonly PosePair[]
  clientName: string
  now: Date
}

export function PoseCompare({ pairs, clientName, now }: PoseCompareProps): JSX.Element {
  const [angle, setAngle] = useState<ProgressPhotoAngle | null>(null)
  const pair = pairs.find((item) => item.angle === angle) ?? pairs[0]

  if (!pair) {
    return (
      <p className="max-w-3xl rounded-card bg-surface-sunken px-4 py-6 text-base text-fg-muted">
        Bu formda fotoğraf yok.
      </p>
    )
  }

  const label = PROGRESS_PHOTO_ANGLE_LABELS[pair.angle]
  return (
    <div className="max-w-3xl space-y-3">
      <ChipFilter
        label="Fotoğraf açısı"
        value={pair.angle}
        onChange={setAngle}
        options={pairs.map((item) => ({
          value: item.angle,
          label: PROGRESS_PHOTO_ANGLE_LABELS[item.angle],
        }))}
      />
      <div className="grid grid-cols-2 gap-2">
        {pair.previous ? (
          <Photo
            key={`${pair.angle}-previous`}
            photo={pair.previous}
            now={now}
            alt={`${clientName}, ${label}, önceki kontrol`}
          />
        ) : (
          <PhotoFrame>
            <p className="max-w-52 text-center text-sm text-fg-muted">
              Bu açıdan ilk fotoğrafı bu, karşılaştıracak eskisi yok.
            </p>
          </PhotoFrame>
        )}
        <Photo
          key={`${pair.angle}-current`}
          photo={pair.current}
          now={now}
          alt={`${clientName}, ${label}, bu kontrol`}
          previousWeight={pair.previous?.weightKg}
        />
      </div>
    </div>
  )
}

function PhotoFrame({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="flex aspect-[3/4] max-h-[min(44dvh,34rem)] w-full items-center justify-center overflow-hidden rounded-card bg-surface-sunken">
      {children}
    </div>
  )
}

interface PhotoProps {
  photo: PosePhoto
  alt: string
  now: Date
  previousWeight?: number | null
}

function Photo({ photo, alt, now, previousWeight }: PhotoProps): JSX.Element {
  const [isBroken, setIsBroken] = useState(false)

  return (
    <figure>
      <PhotoFrame>
        {photo.url && !isBroken ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived address
          <img
            src={photo.url}
            alt={alt}
            onError={() => setIsBroken(true)}
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="flex flex-col items-center gap-2 px-2 text-center text-sm text-fg-muted">
            <ImageOff aria-hidden="true" className="h-6 w-6" />
            Fotoğraf açılamadı
          </span>
        )}
      </PhotoFrame>
      <figcaption className="pt-1.5">
        <span className="block text-sm text-fg-muted">{formatDayMonth(photo.date, now)}</span>
        {photo.weightKg !== null ? (
          <span className="block text-20 font-bold text-fg">
            {formatKg(photo.weightKg)}
            {previousWeight ? `, ${formatDelta(photo.weightKg - previousWeight)}` : ''}
          </span>
        ) : null}
      </figcaption>
    </figure>
  )
}
