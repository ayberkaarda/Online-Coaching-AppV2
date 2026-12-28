import type { ExerciseSuggestion, MesocycleRow } from '@repo/api-client'

import { formatKg } from '@/lib/format'

export const GOAL_LABELS: Record<MesocycleRow['goal'], string> = {
  bulk: 'Kas kazanma',
  cut: 'Yağ yakma',
  recomp: 'Kas kazanırken yağ yakma',
  contest_prep: 'Yarışma hazırlığı',
}

/** "Pazartesi ve Perşembe, 4 × 8" — tells a heavy and a light day of one exercise apart. */
export function describePrescription(suggestion: ExerciseSuggestion): string {
  const days = new Intl.ListFormat('tr-TR', { type: 'conjunction' }).format(suggestion.days)
  const sets =
    suggestion.targetSets && suggestion.targetReps
      ? `${suggestion.targetSets} × ${suggestion.targetReps}`
      : null
  return [days, sets].filter(Boolean).join(', ')
}

/** The evidence behind a suggestion, in the coach's words. */
export function explainSuggestion(suggestion: ExerciseSuggestion): string {
  const weight = formatKg(suggestion.fromWeightKg)
  switch (suggestion.reason) {
    case 'target-met-with-reserve':
      return `Son antrenmanda ${weight} ile bütün setleri tamamladı, üstelik zorlanmadan.`
    case 'target-met-twice':
      return `Son iki antrenmanda ${weight} ile bütün setleri tamamladı.`
    case 'target-missed-twice':
      return `Son iki antrenmanda ${weight} ile hedef tekrarlara ulaşamadı.`
  }
}
