'use client'

// Measurements, progress photos and form checks of the signed-in client.

import type { JSX } from 'react'

import { PageHeading } from '@/components/client/PageHeading'
import { FormChecks } from '@/components/client/progress/FormChecks'
import { MeasurementForm } from '@/components/client/progress/MeasurementForm'
import { ProgressPhotos } from '@/components/progress/ProgressPhotos'
import { TrendPanel } from '@/components/progress/TrendPanel'
import { ChipFilter } from '@/components/ui'

const PARTS = [
  { value: 'measurements', label: 'Ölçümler' },
  { value: 'forms', label: 'Formlar' },
  { value: 'photos', label: 'Fotoğraflar' },
] as const

export interface ClientProgressProps {
  clientId: string
  now: Date
  section: string | null
  onSectionChange: (section: string | null) => void
}

export function ClientProgress({
  clientId,
  now,
  section,
  onSectionChange,
}: ClientProgressProps): JSX.Element {
  const open = PARTS.find((part) => part.value === section)?.value ?? 'measurements'

  return (
    <div className="@container space-y-6">
      <PageHeading title="İlerleme" />
      <ChipFilter
        label="İlerleme bölümü"
        value={open}
        options={PARTS}
        onChange={(next) => onSectionChange(next === 'measurements' ? null : next)}
      />
      {open === 'measurements' ? (
        <div className="grid items-start gap-x-12 gap-y-10 @3xl:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="trend-title" className="space-y-4">
            <h2 id="trend-title" className="text-20 font-bold text-fg">
              Ölçümlerin
            </h2>
            <TrendPanel clientId={clientId} />
          </section>
          <MeasurementForm clientId={clientId} />
        </div>
      ) : null}
      {open === 'forms' ? <FormChecks clientId={clientId} now={now} /> : null}
      {open === 'photos' ? (
        <section aria-labelledby="photos-title" className="max-w-4xl space-y-4">
          <h2 id="photos-title" className="text-20 font-bold text-fg">
            İlerleme fotoğrafların
          </h2>
          <ProgressPhotos clientId={clientId} readOnly={false} />
        </section>
      ) : null}
    </div>
  )
}
