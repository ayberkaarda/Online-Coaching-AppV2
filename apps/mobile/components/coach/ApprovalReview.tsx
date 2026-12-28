// A program that waits for approval, day by day, with the changed days marked. Editing stays on
// the web (ADR-0028); here it is approved as it is, after a second question.

import { useApproveProgram, usePendingApprovals, useWorkoutPlan } from '@repo/api-client'
import { DAY_NAMES, parseWorkoutPlan } from '@repo/types'
import { useState } from 'react'
import { View } from 'react-native'

import { pickApproval } from '../../lib/queue'
import { useTheme } from '../../lib/theme'
import { Body, Button, ErrorState, Sheet, SkeletonRows } from '../ui'

interface ApprovalReviewProps {
  clientId: string
  /** The program from the queue. Without it the newest one is shown. */
  approvalId?: string
}

export function ApprovalReview({ clientId, approvalId }: ApprovalReviewProps) {
  const theme = useTheme()
  const approvals = usePendingApprovals(clientId)
  const plan = useWorkoutPlan(clientId)
  const approve = useApproveProgram()
  const [confirming, setConfirming] = useState(false)

  if (approvals.isLoading || plan.isLoading) {
    return <SkeletonRows rows={7} label="Program yükleniyor" />
  }
  if (approvals.isError || plan.isError) {
    return (
      <ErrorState
        message="Program yüklenemedi"
        onRetry={() => {
          void approvals.refetch()
          void plan.refetch()
        }}
      />
    )
  }
  const approval = pickApproval(approvals.data ?? [], approvalId)
  if (!approval) {
    return (
      <Body color="textSecondary">
        {approvalId ? 'Bu program artık onay beklemiyor.' : 'Onay bekleyen program yok.'}
      </Body>
    )
  }

  const data = approval.workout_data
  const draft = parseWorkoutPlan(typeof data === 'string' ? data : JSON.stringify(data))
  const current = plan.data
  const replaces = current ? DAY_NAMES.some((day) => current[day].trim() !== '') : false
  const filled = DAY_NAMES.filter(
    (day) => draft[day].trim() !== '' || (current?.[day].trim() ?? '') !== ''
  )

  return (
    <View style={{ gap: 16 }}>
      <View>
        {filled.map((day, index) => {
          const text = draft[day].trim()
          const changed = replaces && current?.[day].trim() !== text
          return (
            <View
              key={day}
              style={{
                gap: 4,
                paddingVertical: 14,
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: theme.colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                <Body variant="bodyStrong">{day}</Body>
                {changed ? (
                  <Body variant="bodySmStrong" color="accent">
                    Değişti
                  </Body>
                ) : null}
              </View>
              <Body color={text ? 'textPrimary' : 'textSecondary'}>{text || 'Artık boş'}</Body>
            </View>
          )
        })}
      </View>
      <Button title="Programı onayla" size="lg" onPress={() => setConfirming(true)} />
      <Body variant="bodySm" color="textSecondary">
        Düzenlemek için web uygulamasını aç.
      </Body>

      <Sheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title="Program onaylansın mı?"
      >
        <Body color="textSecondary">
          {replaces
            ? 'Danışanın şimdiki programının yerine geçer ve ona haber gider.'
            : 'Danışanın programı olur ve ona haber gider.'}
        </Body>
        <Button
          title="Onayla"
          size="lg"
          pending={approve.isPending}
          onPress={() =>
            approve.mutate(
              { approvalId: approval.id, clientId, plan: draft },
              { onSettled: () => setConfirming(false) }
            )
          }
        />
      </Sheet>
    </View>
  )
}
