'use client'

import type { JSX } from 'react'
import { useState } from 'react'

import { NewFormCheck } from '@/components/client/progress/NewFormCheck'
import { FormHistoryTab } from '@/components/client-page/FormHistoryTab'

/** The weekly form: a new one on top, what was sent and the answers below. */
export function FormChecks({ clientId, now }: { clientId: string; now: Date }): JSX.Element {
  // A sent form is final. The next one starts from an empty form with its own submission.
  const [formNumber, setFormNumber] = useState(0)

  return (
    <div className="grid items-start gap-x-12 gap-y-10 @4xl:grid-cols-[24rem_minmax(0,1fr)]">
      <NewFormCheck
        key={formNumber}
        clientId={clientId}
        onSent={() => setFormNumber((number) => number + 1)}
      />
      <FormHistoryTab clientId={clientId} now={now} viewer="client" />
    </div>
  )
}
