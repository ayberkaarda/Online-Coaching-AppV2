'use client'

// The guided workout, set by set. Presentation only: the state, the rest timer and saving live
// in `use-live-workout.tsx`.

import { Check, Play, Video } from 'lucide-react'
import { useState } from 'react'
import type { JSX } from 'react'

import {
  buttonOutline,
  buttonPrimary,
  buttonQuiet,
  field,
  fieldLabel,
} from '@/components/ui/controls'
import { formatKg } from '@/lib/format'
import { cn, formatTime } from '@/lib/utils'

export interface GymModeExercise {
  /** `workout_logs.plan_exercise_id` FK'si; plan dışı sette `null`. */
  planExerciseId: string | null
  name: string
  sets: number
  reps: number
  /** `workout_plan_exercises.video_url` — koçun bıraktığı teknik videosu. */
  videoUrl: string | null
  /** Egzersiz kataloğundan gelen hareket görseli (varsa). */
  gifSrc: string | null
  animatedGifSrc: string | null
  equipment: string | null
  targetWeightKg: number | null
  /** "60 × 8, 60 × 8" from the last workout with this exercise. */
  lastTime: string | null
}

export interface GymModeProps {
  dayLabel: string
  exercises: readonly GymModeExercise[]
  currentIndex: number
  currentSet: number
  restSeconds: number
  restTotalSeconds: number
  completedSetCount: number
  plannedSetCount: number
  weight: string
  reps: string
  isSaving: boolean
  onWeightChange: (value: string) => void
  onRepsChange: (value: string) => void
  onCompleteSet: () => void
  onSkipRest: () => void
  onFinish: () => void
}

// ---------------------------------------------------------------------------
// Video embed (§4.1 "video embed")
// ---------------------------------------------------------------------------

/** Gömülü oynatmaya izin verilen sağlayıcılar. Liste dışı hiçbir şey iframe'e girmez. */
const EMBEDDABLE_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'youtu.be',
  'player.vimeo.com',
  'vimeo.com',
])

/**
 * `video_url`'ü gömülebilir bir adrese çevirir; çeviremezse `null` döner ve
 * çağıran taraf düz bağlantı gösterir. SAF fonksiyon — testte doğrudan çağrılır.
 *
 * NEDEN ALLOWLIST: `video_url` serbest metindir ve koç tarafından girilir. Ham
 * değeri doğrudan bir `<iframe src>`e koymak `javascript:`/`data:` şemalarını ve
 * rastgele üçüncü taraf içeriği uygulamanın içine alır. Yalnızca bilinen
 * sağlayıcıların KANONİK embed adresi üretilir; geri kalan her şey iframe'e
 * girmez.
 */
export function toEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null

  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (!EMBEDDABLE_HOSTS.has(url.hostname)) return null

  if (url.hostname === 'youtu.be') {
    const id = url.pathname.replace(/^\//, '')
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null
  }

  if (url.hostname.endsWith('youtube.com')) {
    if (url.pathname.startsWith('/embed/')) return `https://www.youtube.com${url.pathname}`
    const id = url.searchParams.get('v')
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null
  }

  // vimeo.com/<id> veya player.vimeo.com/video/<id>
  const vimeoId = /(?:^\/video\/|^\/)(\d+)/.exec(url.pathname)?.[1]
  return vimeoId ? `https://player.vimeo.com/video/${vimeoId}` : null
}

function ExerciseVideo({ url, name }: { url: string; name: string }): JSX.Element {
  const embed = toEmbedUrl(url)

  if (embed === null) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={cn(buttonQuiet, '-ml-4')}>
        <Video aria-hidden="true" className="h-5 w-5 shrink-0" />
        Tekniği izle
      </a>
    )
  }

  return (
    <iframe
      src={embed}
      title={`${name} tekniği`}
      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="aspect-video w-full rounded-card border border-border"
    />
  )
}

// ---------------------------------------------------------------------------

export default function GymMode({
  dayLabel,
  exercises,
  currentIndex,
  currentSet,
  restSeconds,
  restTotalSeconds,
  completedSetCount,
  plannedSetCount,
  weight,
  reps,
  isSaving,
  onWeightChange,
  onRepsChange,
  onCompleteSet,
  onSkipRest,
  onFinish,
}: GymModeProps): JSX.Element {
  const [isGifPlaying, setIsGifPlaying] = useState(false)
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null)

  const currentExercise = exercises[currentIndex]
  const isResting = restSeconds > 0
  const isFinished = currentExercise === undefined

  // Duran kare (katalog `image`) ile hareketli kare (katalog `gif_url`) arasında
  // hover ile geçilir; biri yoksa diğeri her iki durumda da kullanılır.
  const stillSrc = currentExercise?.gifSrc ?? currentExercise?.animatedGifSrc ?? null
  const motionSrc = currentExercise?.animatedGifSrc ?? currentExercise?.gifSrc ?? null
  const shownSrc = isGifPlaying ? motionSrc : stillSrc

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-31 font-extrabold text-fg">{dayLabel} antrenmanı</h1>
          <p className="text-base text-fg-muted">
            {completedSetCount} / {plannedSetCount} set tamamlandı
          </p>
        </div>
        {isFinished ? null : (
          <button
            type="button"
            onClick={onFinish}
            disabled={isSaving}
            aria-busy={isSaving}
            className={buttonOutline}
          >
            Bitir
          </button>
        )}
      </header>

      <ProgressLine
        label="Antrenman ilerlemesi"
        value={completedSetCount}
        max={Math.max(completedSetCount, plannedSetCount, 1)}
        valueText={`${completedSetCount} / ${plannedSetCount} set`}
        isComplete={isFinished}
      />

      {isFinished ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <Check aria-hidden="true" className="mt-1 h-7 w-7 shrink-0 text-success" />
            <div>
              <h2 className="text-25 font-bold text-fg">Antrenman tamam</h2>
              <p className="mt-1 text-base text-fg-muted">
                Bugünün tüm hareketlerini bitirdin. Kaydedince koçun da görür.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFinish}
            disabled={isSaving}
            aria-busy={isSaving}
            className={cn(buttonPrimary, 'min-h-14 w-full text-20')}
          >
            Kaydet ve bitir
          </button>
        </div>
      ) : isResting ? (
        <div className="space-y-5">
          <h2 className="text-20 font-bold text-fg">Dinlenme</h2>
          <p
            role="timer"
            aria-label={`Dinlenme süresi ${formatTime(restSeconds)}`}
            className="font-mono text-[clamp(4.5rem,22vw,7.5rem)] leading-none font-bold text-fg"
          >
            {formatTime(restSeconds)}
          </p>
          <ProgressLine
            label="Dinlenme"
            value={Math.max(0, restTotalSeconds - restSeconds)}
            max={Math.max(1, restTotalSeconds)}
            valueText={`${formatTime(restSeconds)} kaldı`}
          />
          <p className="text-base text-fg">
            Sırada <strong className="font-bold">{currentExercise.name}</strong>, set {currentSet} /{' '}
            {currentExercise.sets}
          </p>
          <button
            type="button"
            onClick={onSkipRest}
            className={cn(buttonOutline, 'min-h-14 w-full')}
          >
            Dinlenmeyi atla
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-25 font-bold [overflow-wrap:anywhere] text-fg">
              {currentExercise.name}
            </h2>
            <p className="text-20 text-fg">
              Set {currentSet} / {currentExercise.sets}, {currentExercise.reps} tekrar
              {currentExercise.targetWeightKg === null
                ? ''
                : `, ${formatKg(currentExercise.targetWeightKg)}`}
            </p>
            {currentExercise.lastTime ? (
              <p className="text-base text-fg-muted">
                Geçen sefer <span className="font-mono">{currentExercise.lastTime}</span>
              </p>
            ) : null}
            <p className="sr-only" aria-live="polite">
              {currentExercise.name}, set {currentSet} / {currentExercise.sets}, hedef{' '}
              {currentExercise.reps} tekrar.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="live-weight" className={fieldLabel}>
                Kilo (kg)
              </label>
              <input
                id="live-weight"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={weight}
                onChange={(e) => onWeightChange(e.target.value)}
                className={cn(field, 'min-h-16 text-center font-mono text-25 font-bold')}
              />
            </div>
            <div>
              <label htmlFor="live-reps" className={fieldLabel}>
                Tekrar
              </label>
              <input
                id="live-reps"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={reps}
                onChange={(e) => onRepsChange(e.target.value)}
                placeholder={currentExercise.reps.toString()}
                className={cn(field, 'min-h-16 text-center font-mono text-25 font-bold')}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onCompleteSet}
            className={cn(buttonPrimary, 'min-h-14 w-full text-20')}
          >
            {currentSet === currentExercise.sets ? 'Son seti tamamla' : 'Seti tamamla'}
          </button>

          <div className="space-y-4 border-t border-border pt-5">
            <p className="text-base text-fg-muted">
              Hareket {currentIndex + 1} / {exercises.length}
              {currentExercise.equipment ? `, ${currentExercise.equipment}` : ''}
            </p>
            {shownSrc === null || shownSrc === brokenSrc ? null : (
              <button
                type="button"
                aria-pressed={isGifPlaying}
                aria-label={
                  isGifPlaying ? 'Hareketi durdur' : `${currentExercise.name} hareketini oynat`
                }
                onClick={() => setIsGifPlaying((current) => !current)}
                className="relative block aspect-video w-full overflow-hidden rounded-card bg-surface-sunken"
              >
                <img
                  src={shownSrc}
                  onError={() => setBrokenSrc(shownSrc)}
                  alt={`${currentExercise.name} hareketinin gösterimi`}
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
                {isGifPlaying ? null : (
                  <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-control bg-fg px-3 py-2 text-base font-bold text-canvas">
                    <Play aria-hidden="true" className="h-4 w-4 shrink-0" />
                    Oynat
                  </span>
                )}
              </button>
            )}
            {currentExercise.videoUrl ? (
              <ExerciseVideo url={currentExercise.videoUrl} name={currentExercise.name} />
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}

function ProgressLine({
  label,
  value,
  max,
  valueText,
  isComplete = false,
}: {
  label: string
  value: number
  max: number
  valueText: string
  isComplete?: boolean
}): JSX.Element {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      className="h-2 overflow-hidden rounded-pill bg-accent-soft"
    >
      <div
        className={cn('h-full origin-left', isComplete ? 'bg-success' : 'bg-accent')}
        style={{ transform: `scaleX(${Math.min(1, value / max)})` }}
      />
    </div>
  )
}
