import { Trash2 } from 'lucide-react'
import type { JSX } from 'react'

import type { NutritionLog } from '@repo/api-client'

import { formatDateTR } from '@/lib/utils'

export interface MealLogListProps {
  logs: NutritionLog[]
  /** Yalnızca danışan KENDİ kaydını silebilir; koç görünümünde `false` — SUNULMAZ (RLS zaten reddeder, ama arayüz hiç teklif etmez). */
  allowDelete: boolean
  onDelete?: (log: NutritionLog) => void
  isDeleting?: boolean
}

export function MealLogList({
  logs,
  allowDelete,
  onDelete,
  isDeleting,
}: MealLogListProps): JSX.Element {
  if (logs.length === 0) {
    return <p className="py-6 text-center text-xs font-bold text-fg-muted">Henüz öğün kaydı yok.</p>
  }

  return (
    <ul className="space-y-2">
      {logs.map((log) => (
        <li
          key={log.id}
          className="flex items-center justify-between gap-3 rounded-control border border-border bg-canvas p-3 text-sm"
        >
          <div className="min-w-0">
            <p className="truncate font-bold text-fg">{log.description}</p>
            <p className="text-xs text-fg-muted">
              {formatDateTR(log.log_date)}
              {log.kcal !== null && ` · ${log.kcal} kcal`}
              {log.protein_g !== null && ` · P ${log.protein_g}g`}
              {log.carb_g !== null && ` · K ${log.carb_g}g`}
              {log.fat_g !== null && ` · Y ${log.fat_g}g`}
            </p>
          </div>
          {allowDelete && (
            <button
              type="button"
              onClick={() => onDelete?.(log)}
              disabled={isDeleting}
              aria-label={`${log.description} kaydını sil`}
              className="shrink-0 rounded-control p-2 text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
