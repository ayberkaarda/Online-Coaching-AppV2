'use client'

// Which screens the signed-in user may see. This only picks the right screen; the database
// (RLS and the aal2 gate) is what protects the data.

import { useIsCoach, useMfaStatus, useSession } from '@repo/api-client'

import { useHydrated } from '@/lib/use-hydrated'

/** `locked` is a coach who still has to finish the second sign-in step. */
export type CoachAccess = 'loading' | 'signed-out' | 'client' | 'locked' | 'coach'

export function useCoachAccess(): CoachAccess {
  const hydrated = useHydrated()
  const { data: session, isLoading } = useSession()
  const coachQuery = useIsCoach(Boolean(session))
  const mfaQuery = useMfaStatus()

  if (!hydrated || isLoading) return 'loading'
  if (!session) return 'signed-out'
  if (coachQuery.isPending) return 'loading'
  // An unanswered role check falls back to the client screens, which show no foreign data.
  if (coachQuery.data !== true) return 'client'
  if (mfaQuery.isPending) return 'loading'
  if (mfaQuery.data && (!mfaQuery.data.hasVerifiedFactor || mfaQuery.data.needsStepUp)) {
    return 'locked'
  }
  return 'coach'
}
