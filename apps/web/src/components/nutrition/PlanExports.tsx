import { Download, FileSpreadsheet } from 'lucide-react'
import type { JSX } from 'react'

import { DAY_NAMES, type NutritionPlan } from '@repo/types'

import { downloadCSV } from '@/lib/utils'

export function PlanExports({
  plan,
  onDownloadImage,
}: {
  plan: NutritionPlan
  onDownloadImage: () => void
}): JSX.Element {
  const downloadPlan = (): void => {
    // One row, one column per day.
    const row = Object.fromEntries(DAY_NAMES.map((day) => [day, plan[day]] as const))
    downloadCSV([row], 'Beslenme_Programi', false)
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={onDownloadImage}
        className="flex items-center gap-1.5 rounded-control bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent"
      >
        <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Görsel İndir
      </button>
      <button
        type="button"
        onClick={downloadPlan}
        className="flex items-center gap-1.5 rounded-control bg-success/10 px-3 py-1.5 text-xs font-bold text-success"
      >
        <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> CSV İndir
      </button>
    </div>
  )
}
