import { Download, FileSpreadsheet } from 'lucide-react'
import type { JSX } from 'react'

import { DAY_NAMES, type NutritionPlan } from '@repo/types'

import { buttonOutline } from '@/components/ui'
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
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onDownloadImage} className={buttonOutline}>
        <Download aria-hidden="true" className="h-5 w-5 shrink-0" /> Görsel indir
      </button>
      <button type="button" onClick={downloadPlan} className={buttonOutline}>
        <FileSpreadsheet aria-hidden="true" className="h-5 w-5 shrink-0" /> CSV indir
      </button>
    </div>
  )
}
