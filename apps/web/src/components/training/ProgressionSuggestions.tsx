'use client'

// Rule-based weight suggestions. Each one shows what it is based on; the coach can change the
// weight, accept it or dismiss it. Nothing reaches the plan without that decision.

import type { JSX } from 'react'
import { useId, useState } from 'react'
import { toast } from 'sonner'

import {
  describeError,
  useDecideProgression,
  useProgressionSuggestions,
  type DecideProgressionInput,
  type ExerciseSuggestion,
} from '@repo/api-client'

import { describePrescription, explainSuggestion } from '@/components/training/labels'
import { QueryState, SkeletonCard, buttonOutline, buttonPrimary, field } from '@/components/ui'
import { formatDayMonth, formatDelta, formatKg, formatNumber } from '@/lib/format'

export function ProgressionSuggestions({ clientId }: { clientId: string }): JSX.Element {
  const { suggestions, isLoading, error, refresh } = useProgressionSuggestions(clientId)

  return (
    <section aria-labelledby="suggestions-title" className="max-w-3xl space-y-3">
      <h2 id="suggestions-title" className="text-20 font-bold text-fg">
        Ağırlık önerileri
      </h2>
      <p className="max-w-prose text-base text-fg-muted">
        Biten antrenmanların kayıtlarına bakan sabit bir kuraldan gelir. Sen kabul etmeden plan
        değişmez; kabul edersen danışana bildirim gider.
      </p>
      <QueryState
        isLoading={isLoading}
        isError={Boolean(error)}
        error={error}
        onRetry={() => void refresh().catch(() => undefined)}
        skeleton={<SkeletonCard />}
      >
        {suggestions.length === 0 ? (
          <p className="border-t border-border py-6 text-base text-fg">
            Şu an öneri yok. Yeni antrenmanlar bitince burada çıkar.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {suggestions.map((suggestion) => (
              <SuggestionRow
                // New evidence is a new suggestion, so the typed weight starts over.
                key={`${suggestion.planExerciseIds.join()}:${suggestion.evidenceAt}`}
                clientId={clientId}
                suggestion={suggestion}
                onRefresh={refresh}
              />
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  )
}

/** The same proposal from the same evidence; anything else has to be looked at again. */
function isUnchanged(shown: ExerciseSuggestion, current: readonly ExerciseSuggestion[]): boolean {
  const fingerprint = JSON.stringify(shown)
  return current.some((suggestion) => JSON.stringify(suggestion) === fingerprint)
}

function SuggestionRow({
  clientId,
  suggestion,
  onRefresh,
}: {
  clientId: string
  suggestion: ExerciseSuggestion
  /** Reads the plan, the logs, the workouts and the decisions again. */
  onRefresh: () => Promise<readonly ExerciseSuggestion[]>
}): JSX.Element {
  const inputId = useId()
  const decide = useDecideProgression(clientId)
  const [weight, setWeight] = useState(formatNumber(suggestion.toWeightKg))

  const toWeightKg = Number(weight.replace(',', '.'))
  const isValid = weight.trim() !== '' && Number.isFinite(toWeightKg) && toWeightKg > 0
  const { exerciseName } = suggestion
  const [isChecking, setIsChecking] = useState(false)
  const isBusy = isChecking || decide.isPending

  async function send(input: Omit<DecideProgressionInput, 'suggestion'>): Promise<void> {
    setIsChecking(true)
    try {
      if (!isUnchanged(suggestion, await onRefresh())) {
        toast.info(`${exerciseName} için öneri bu arada değişti. Karar kaydedilmedi.`)
        return
      }
    } catch {
      toast.error('Güncel kayıtlar okunamadı. Karar kaydedilmedi.')
      return
    } finally {
      setIsChecking(false)
    }
    decide.mutate({ suggestion, ...input })
  }

  return (
    <li className="gap-x-8 gap-y-4 py-5 @2xl:flex @2xl:items-end @2xl:justify-between">
      <div className="min-w-0 space-y-1">
        <h3 className="text-base font-bold [overflow-wrap:anywhere] text-fg">{exerciseName}</h3>
        <p className="text-sm text-fg-muted">{describePrescription(suggestion)}</p>
        <p className="pt-1 text-25 font-extrabold text-fg">
          {formatKg(suggestion.toWeightKg)}{' '}
          <span className="text-base font-normal text-fg-muted">
            {formatKg(suggestion.fromWeightKg)} yerine,{' '}
            {formatDelta(suggestion.toWeightKg - suggestion.fromWeightKg)}
          </span>
        </p>
        <p className="max-w-prose text-base text-fg">
          {explainSuggestion(suggestion)}{' '}
          <span className="whitespace-nowrap text-fg-muted">
            Son kayıt {formatDayMonth(suggestion.evidenceAt)}.
          </span>
        </p>
      </div>

      <div className="mt-4 shrink-0 space-y-2 @2xl:mt-0">
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-24 @2xl:w-32">
            <label
              htmlFor={inputId}
              className="mb-1 block text-sm font-bold whitespace-nowrap text-fg"
            >
              Yeni ağırlık (kg)
              <span className="sr-only">, {exerciseName}</span>
            </label>
            <input
              id={inputId}
              inputMode="decimal"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              aria-invalid={!isValid}
              className={`${field} font-mono font-bold`}
            />
          </div>
          <button
            type="button"
            disabled={!isValid || isBusy}
            aria-busy={isBusy}
            onClick={() => void send({ decision: 'accepted', toWeightKg })}
            aria-label={`${exerciseName} önerisini kabul et`}
            className={buttonPrimary}
          >
            Kabul et
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void send({ decision: 'dismissed' })}
            aria-label={`${exerciseName} önerisini şimdilik geç`}
            className={buttonOutline}
          >
            Şimdi değil
          </button>
        </div>
        {decide.isError ? (
          <p role="alert" className="max-w-xs text-sm text-danger">
            {describeError(decide.error)}{' '}
            <button
              type="button"
              onClick={() =>
                void onRefresh().then(
                  () => decide.reset(),
                  () => toast.error('Güncel kayıtlar okunamadı.')
                )
              }
              className="min-h-11 font-bold underline underline-offset-2"
            >
              Öneriyi yenile
            </button>
          </p>
        ) : null}
      </div>
    </li>
  )
}
