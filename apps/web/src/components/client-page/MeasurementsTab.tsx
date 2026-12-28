'use client'

import type { JSX } from 'react'

import { ProgressPhotos } from '@/components/progress/ProgressPhotos'
import { TrendPanel } from '@/components/progress/TrendPanel'

/** Measurements and progress photos. Only the client can add or change them. */
export function MeasurementsTab({ clientId }: { clientId: string }): JSX.Element {
  return (
    <div className="space-y-10">
      <section aria-labelledby="measurements-title" className="space-y-3">
        <h2 id="measurements-title" className="text-20 font-bold text-fg">
          Danışanın ölçüm geçmişi (salt okunur)
        </h2>
        <TrendPanel clientId={clientId} />
      </section>
      <section aria-labelledby="photos-title" className="space-y-3">
        <h2 id="photos-title" className="text-20 font-bold text-fg">
          İlerleme fotoğrafları
        </h2>
        <ProgressPhotos clientId={clientId} readOnly />
      </section>
    </div>
  )
}
