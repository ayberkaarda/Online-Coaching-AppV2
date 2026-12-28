'use client'

// One technique video per exercise of the saved plan. The client sees it during the workout.

import type { FormEvent, JSX } from 'react'
import { useId, useState } from 'react'

import {
  describeError,
  useSaveExerciseVideo,
  useWorkoutPlanExercises,
  type PlanExerciseRow,
} from '@repo/api-client'
import { DAY_NAMES } from '@repo/types'

import {
  QueryState,
  SkeletonTable,
  buttonOutline,
  buttonPrimary,
  buttonQuiet,
  field,
} from '@/components/ui'

export function ExerciseVideos({ clientId }: { clientId: string }): JSX.Element {
  const planQuery = useWorkoutPlanExercises(clientId)
  const rows = (planQuery.data ?? []).filter((row) => row.name?.trim())
  const days = DAY_NAMES.map((day) => ({
    day,
    rows: rows.filter((row) => row.day === day).sort((a, b) => a.position - b.position),
  })).filter((group) => group.rows.length > 0)

  return (
    <section aria-labelledby="videos-title" className="max-w-3xl space-y-3">
      <h2 id="videos-title" className="text-20 font-bold text-fg">
        Teknik videoları
      </h2>
      <p className="max-w-prose text-base text-fg-muted">
        Danışan antrenmanda hareketin yanında görür. Yalnızca https:// ile başlayan bağlantı
        eklenir.
      </p>
      <QueryState
        isLoading={planQuery.isLoading}
        isError={planQuery.isError}
        error={planQuery.error}
        onRetry={() => void planQuery.refetch()}
        skeleton={<SkeletonTable rows={6} cols={2} />}
      >
        {days.length === 0 ? (
          <p className="border-t border-border py-6 text-base text-fg">
            Kayıtlı programda hareket yok. Önce programı kaydet.
          </p>
        ) : (
          days.map((group) => (
            <section key={group.day} className="pt-2">
              <h3 className="border-b border-border pb-2 text-base font-bold text-fg">
                {group.day}
              </h3>
              <ul className="divide-y divide-border">
                {group.rows.map((row) => (
                  <VideoRow key={row.id} clientId={clientId} row={row} />
                ))}
              </ul>
            </section>
          ))
        )}
      </QueryState>
    </section>
  )
}

function VideoRow({ clientId, row }: { clientId: string; row: PlanExerciseRow }): JSX.Element {
  const inputId = useId()
  const save = useSaveExerciseVideo(clientId)
  const [isEditing, setIsEditing] = useState(false)
  const [url, setUrl] = useState(row.video_url ?? '')

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate({ planExerciseId: row.id, url }, { onSuccess: () => setIsEditing(false) })
  }

  function open(): void {
    setUrl(row.video_url ?? '')
    save.reset()
    setIsEditing(true)
  }

  return (
    <li className="py-1.5">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <p className="min-w-0 flex-1 basis-48 text-base [overflow-wrap:anywhere] text-fg">
          {row.name}
        </p>
        {isEditing ? null : (
          <div className="flex flex-wrap items-center gap-1">
            {row.video_url ? (
              <a
                href={row.video_url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${row.name} videosunu yeni sekmede aç`}
                className={buttonQuiet}
              >
                Videoyu aç
              </a>
            ) : null}
            <button
              type="button"
              onClick={open}
              aria-label={`${row.name} için ${row.video_url ? 'videoyu değiştir' : 'video ekle'}`}
              className={buttonQuiet}
            >
              {row.video_url ? 'Değiştir' : 'Video ekle'}
            </button>
          </div>
        )}
      </div>
      {isEditing ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-2 pb-3">
          <label htmlFor={inputId} className="sr-only">
            {row.name} video bağlantısı
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={inputId}
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
              autoFocus
              aria-invalid={save.isError}
              className={`${field} min-w-0 flex-1 basis-64`}
            />
            <button type="submit" disabled={save.isPending} className={buttonPrimary}>
              Kaydet
            </button>
            <button type="button" onClick={() => setIsEditing(false)} className={buttonOutline}>
              Vazgeç
            </button>
          </div>
          {save.isError ? (
            <p role="alert" className="text-base font-bold text-danger">
              {describeError(save.error)}
            </p>
          ) : row.video_url ? (
            <p className="text-sm text-fg-muted">Bağlantıyı silmek için alanı boş kaydet.</p>
          ) : null}
        </form>
      ) : null}
    </li>
  )
}
