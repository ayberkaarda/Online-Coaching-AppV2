'use client'

import { ImageOff } from 'lucide-react'
import type { JSX } from 'react'
import { useState } from 'react'

import {
  PROGRESS_PHOTO_ANGLES,
  PROGRESS_PHOTO_ANGLE_LABELS,
  type ProgressPhotoAngle,
  type ProgressPhotoWithUrl,
} from '@repo/api-client'

import { BeforeAfterSlider } from '@/components/progress/BeforeAfterSlider'
import { describePhoto } from '@/components/progress/photo-text'
import { ChipFilter, field, fieldLabel } from '@/components/ui'
import { formatDayMonth } from '@/lib/format'

/** Two photos of the same angle on top of each other. `photos` comes newest first. */
export function PhotoCompare({ photos }: { photos: readonly ProgressPhotoWithUrl[] }): JSX.Element {
  const [angle, setAngle] = useState<ProgressPhotoAngle>('front')
  const [beforeId, setBeforeId] = useState<string | null>(null)
  const [afterId, setAfterId] = useState<string | null>(null)

  const choices = photos.filter((photo) => photo.angle === angle)
  // Ids of another angle are not found, so a new angle starts with its first and latest photo.
  const before = choices.find((photo) => photo.id === beforeId) ?? choices.at(-1)
  const after = choices.find((photo) => photo.id === afterId) ?? choices[0]

  return (
    <section aria-labelledby="photo-compare-title" className="max-w-md space-y-3">
      <h3 id="photo-compare-title" className="text-20 font-bold text-fg">
        Öncesi ve sonrası
      </h3>
      <ChipFilter
        label="Karşılaştırma açısı"
        value={angle}
        options={PROGRESS_PHOTO_ANGLES.map((value) => ({
          value,
          label: PROGRESS_PHOTO_ANGLE_LABELS[value],
        }))}
        onChange={setAngle}
      />
      {choices.length >= 2 && before && after ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <PhotoSelect
              id="progress-photo-before"
              label="Öncesi"
              value={before.id}
              choices={choices}
              onChange={setBeforeId}
            />
            <PhotoSelect
              id="progress-photo-after"
              label="Sonrası"
              value={after.id}
              choices={choices}
              onChange={setAfterId}
            />
          </div>
          {before.signedUrl && after.signedUrl ? (
            <BeforeAfterSlider
              beforeUrl={before.signedUrl}
              beforeAlt={`Öncesi: ${describePhoto(before)}`}
              afterUrl={after.signedUrl}
              afterAlt={`Sonrası: ${describePhoto(after)}`}
            />
          ) : (
            <p className="flex items-center gap-3 py-4 text-base text-fg">
              <ImageOff aria-hidden="true" className="h-6 w-6 shrink-0 text-fg-muted" />
              Bu fotoğraflar yüklenemedi.
            </p>
          )}
        </>
      ) : (
        <p className="text-base text-fg-muted">
          {PROGRESS_PHOTO_ANGLE_LABELS[angle]} açısında karşılaştırma için en az 2 fotoğraf gerekli.
        </p>
      )}
    </section>
  )
}

function PhotoSelect({
  id,
  label,
  value,
  choices,
  onChange,
}: {
  id: string
  label: string
  value: string
  choices: readonly ProgressPhotoWithUrl[]
  onChange: (id: string) => void
}): JSX.Element {
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={field}
      >
        {choices.map((photo) => (
          <option key={photo.id} value={photo.id}>
            {formatDayMonth(photo.taken_on)}
          </option>
        ))}
      </select>
    </div>
  )
}
