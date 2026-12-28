'use client'

// The client's training: the program, the planned blocks, the log and their own draft.

import type { JSX } from 'react'

import type { WorkoutPlan } from '@repo/types'

import { PageHeading } from '@/components/client/PageHeading'
import { BlocksSection } from '@/components/client/training/BlocksSection'
import { DraftSection } from '@/components/client/training/DraftSection'
import { ProgramSection } from '@/components/client/training/ProgramSection'
import { SessionHistory } from '@/components/client-page/SessionHistory'
import { ChipFilter } from '@/components/ui'

const PARTS = [
  { value: 'program', label: 'Program' },
  { value: 'blocks', label: 'Bloklar' },
  { value: 'log', label: 'Kayıtlar' },
  { value: 'draft', label: 'Taslak' },
] as const

export interface ClientTrainingProps {
  clientId: string
  now: Date
  section: string | null
  onSectionChange: (section: string | null) => void
  onStartWorkout: (draft?: WorkoutPlan) => void
}

export function ClientTraining({
  clientId,
  now,
  section,
  onSectionChange,
  onStartWorkout,
}: ClientTrainingProps): JSX.Element {
  const open = PARTS.find((part) => part.value === section)?.value ?? 'program'

  return (
    <div className="@container space-y-6">
      <PageHeading title="Antrenman" />
      <ChipFilter
        label="Antrenman bölümü"
        value={open}
        options={PARTS}
        onChange={(next) => onSectionChange(next === 'program' ? null : next)}
      />
      {open === 'program' ? (
        <ProgramSection clientId={clientId} now={now} onStartWorkout={() => onStartWorkout()} />
      ) : null}
      {open === 'blocks' ? <BlocksSection clientId={clientId} /> : null}
      {open === 'log' ? <SessionHistory clientId={clientId} /> : null}
      {open === 'draft' ? (
        <DraftSection clientId={clientId} now={now} onStartWorkout={onStartWorkout} />
      ) : null}
    </div>
  )
}
