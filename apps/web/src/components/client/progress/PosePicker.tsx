'use client'

import { Camera } from 'lucide-react'
import type { ChangeEvent, JSX } from 'react'
import { useEffect, useState } from 'react'

import { ALLOWED_IMAGE_MIME, validateImageFile } from '@repo/api-client/upload-validation'

import { cn } from '@/lib/utils'

export interface PosePickerProps {
  id: string
  label: string
  hint: string
  file: File | null
  onChange: (file: File | null) => void
  isDisabled?: boolean
  error?: string
}

/** One photo of the form, with its preview. The file is checked as soon as it is picked. */
export function PosePicker({
  id,
  label,
  hint,
  file,
  onChange,
  isDisabled = false,
  error,
}: PosePickerProps): JSX.Element {
  const [refusal, setRefusal] = useState<string | null>(null)
  const [shown, setShown] = useState<{ file: File; url: string } | null>(null)
  const preview = file && shown?.file === file ? shown.url : null
  const problem = refusal ?? error

  async function handleChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.target
    const picked = input.files?.[0]
    if (!picked) return
    const result = await validateImageFile(picked)
    // The same file can be picked again after it was removed or refused.
    input.value = ''
    setRefusal(result.ok ? null : result.message)
    if (!result.ok) return
    setShown({ file: picked, url: URL.createObjectURL(picked) })
    onChange(picked)
  }

  // The preview address holds the whole photo in memory until it is given back.
  const shownUrl = shown?.url
  useEffect(() => (shownUrl ? () => URL.revokeObjectURL(shownUrl) : undefined), [shownUrl])

  return (
    <div className="min-w-0">
      <input
        id={id}
        type="file"
        accept={ALLOWED_IMAGE_MIME.join(',')}
        disabled={isDisabled}
        onChange={(event) => void handleChange(event)}
        aria-label={`${label} fotoğraf`}
        aria-describedby={problem ? `${id}-hint ${id}-error` : `${id}-hint`}
        aria-invalid={problem ? 'true' : 'false'}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className={cn(
          'flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-control border text-base text-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring peer-disabled:pointer-events-none peer-disabled:opacity-50',
          preview ? 'border-transparent bg-surface-sunken' : 'bg-surface hover:bg-surface-sunken',
          !preview && (problem ? 'border-danger' : 'border-border-control')
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <>
            <Camera aria-hidden="true" className="h-7 w-7" />
            <span className="font-bold">{label}</span>
          </>
        )}
      </label>
      <div className="mt-1 flex min-h-11 items-center justify-between gap-2 text-sm">
        <p id={`${id}-hint`} className="text-fg-muted">
          {file ? `${label}, eklendi` : hint}
        </p>
        {file ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={isDisabled}
            aria-label={`${label} fotoğrafı kaldır`}
            className="-mr-2 min-h-11 rounded-control px-2 font-bold text-accent hover:bg-accent-soft disabled:opacity-50"
          >
            Kaldır
          </button>
        ) : null}
      </div>
      {problem ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-bold text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
