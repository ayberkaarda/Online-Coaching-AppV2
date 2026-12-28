'use client'

import { ImagePlus } from 'lucide-react'
import type { ChangeEvent, JSX } from 'react'
import { useState } from 'react'

import {
  PROGRESS_PHOTO_ANGLES,
  PROGRESS_PHOTO_ANGLE_LABELS,
  useUploadProgressPhoto,
  type ProgressPhotoAngle,
} from '@repo/api-client'
import { todayIsoDate } from '@repo/api-client/date'
import { ALLOWED_IMAGE_MIME, validateImageFile } from '@repo/api-client/upload-validation'

import { buttonOutline, buttonPrimary, field, fieldLabel } from '@/components/ui'
import { cn } from '@/lib/utils'

/** Adds one photo under today's date. */
export function PhotoUpload({ clientId }: { clientId: string }): JSX.Element {
  const uploadPhoto = useUploadProgressPhoto()
  const [angle, setAngle] = useState<ProgressPhotoAngle>('front')
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function handleChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.target
    const picked = input.files?.[0]
    if (!picked) return
    // Size, type and content are checked as soon as the file is picked.
    const result = await validateImageFile(picked)
    input.value = ''
    setFile(result.ok ? picked : null)
    setProblem(result.ok ? null : result.message)
  }

  function handleUpload(): void {
    if (!file) {
      setProblem('Önce bir fotoğraf seç.')
      return
    }
    uploadPhoto
      // The user's own calendar day, sent on purpose: the database default is the UTC day
      // (`@repo/api-client/date`).
      .mutateAsync({ clientId, angle, file, takenOn: todayIsoDate() })
      .then(() => {
        setFile(null)
        setProblem(null)
      })
      // The hook has already told the user; the chosen photo stays for another try.
      .catch(() => undefined)
  }

  return (
    <div className="space-y-2">
      <h3 className="text-base font-bold text-fg">Yeni fotoğraf</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-28">
          <label htmlFor="progress-photo-angle" className={fieldLabel}>
            Açı
          </label>
          <select
            id="progress-photo-angle"
            value={angle}
            onChange={(event) => setAngle(event.target.value as ProgressPhotoAngle)}
            className={field}
          >
            {PROGRESS_PHOTO_ANGLES.map((value) => (
              <option key={value} value={value}>
                {PROGRESS_PHOTO_ANGLE_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <input
            id="progress-photo-file"
            type="file"
            accept={ALLOWED_IMAGE_MIME.join(',')}
            disabled={uploadPhoto.isPending}
            onChange={(event) => void handleChange(event)}
            aria-label="Fotoğraf"
            aria-invalid={problem ? 'true' : 'false'}
            aria-describedby={problem ? 'progress-photo-file-error' : undefined}
            className="peer sr-only"
          />
          <label
            htmlFor="progress-photo-file"
            className={cn(
              buttonOutline,
              'max-w-full cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring peer-disabled:pointer-events-none peer-disabled:opacity-50'
            )}
          >
            <ImagePlus aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className="max-w-56 truncate">{file ? file.name : 'Fotoğraf seç'}</span>
          </label>
        </div>
        <button
          type="button"
          onClick={handleUpload}
          disabled={uploadPhoto.isPending}
          aria-busy={uploadPhoto.isPending}
          className={buttonPrimary}
        >
          {uploadPhoto.isPending ? 'Yükleniyor' : 'Fotoğrafı yükle'}
        </button>
      </div>
      {problem ? (
        <p id="progress-photo-file-error" role="alert" className="text-sm font-bold text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
