// Weight suggestions from the logged sets, for the coach only. A fixed rule makes them, the
// reason is written next to each one, and nothing changes in the plan until the coach decides.

import {
  useDecideProgression,
  useProgressionSuggestions,
  type ExerciseSuggestion,
} from '@repo/api-client'
import { View } from 'react-native'

import { formatNumber } from '../../lib/format'
import { useTheme } from '../../lib/theme'
import { Body, Button, SectionHeader } from '../ui'

const REASON: Record<ExerciseSuggestion['reason'], string> = {
  'target-met-with-reserve': 'Son antrenmanda bütün setleri RPE 8 ya da altında tamamladı.',
  'target-met-twice': 'Son iki antrenmanda bütün setleri tamamladı.',
  'target-missed-twice': 'Son iki antrenmanda hedef tekrarlara ulaşamadı.',
}

export function Suggestions({ clientId }: { clientId: string }) {
  const theme = useTheme()
  const { suggestions } = useProgressionSuggestions(clientId)
  const decide = useDecideProgression(clientId)
  if (suggestions.length === 0) return null

  return (
    <View style={{ gap: 4 }}>
      <SectionHeader title="Ağırlık önerileri" />
      {suggestions.map((suggestion, index) => {
        const pending =
          decide.isPending &&
          decide.variables.suggestion.planExerciseIds.join() === suggestion.planExerciseIds.join()
        const to = formatNumber(suggestion.toWeightKg)
        return (
          <View
            key={suggestion.planExerciseIds.join()}
            style={{
              gap: 12,
              paddingVertical: 14,
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: theme.colors.border,
            }}
          >
            <View style={{ gap: 2 }}>
              <Body variant="bodyStrong">{suggestion.exerciseName}</Body>
              <Body>{`${formatNumber(suggestion.fromWeightKg)} kg yerine ${to} kg`}</Body>
              <Body variant="bodySm" color="textSecondary">
                {`${REASON[suggestion.reason]} ${suggestion.days.join(', ')}.`}
              </Body>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button
                title={`Hedefi ${to} kg yap`}
                pending={pending && decide.variables.decision === 'accepted'}
                disabled={decide.isPending}
                onPress={() => decide.mutate({ suggestion, decision: 'accepted' })}
                accessibilityLabel={`${suggestion.exerciseName} hedefini ${to} kilogram yap`}
              />
              <Button
                title="Geç"
                variant="secondary"
                pending={pending && decide.variables.decision === 'dismissed'}
                disabled={decide.isPending}
                onPress={() => decide.mutate({ suggestion, decision: 'dismissed' })}
                accessibilityLabel={`${suggestion.exerciseName} önerisini geç`}
              />
            </View>
          </View>
        )
      })}
    </View>
  )
}
