'use client'

// Which screens the signed-in user may see. This only picks the right screen; the database
// (RLS and the aal2 gate) is what protects the data.

import { useIsCoach, useMfaStatus, useSession } from '@repo/api-client'

import { useHydrated } from '@/lib/use-hydrated'

/**
 * `locked` is a coach who still has to finish the second sign-in step. `error` is a coach whose
 * second step could not be checked; the coach screens stay closed until it was.
 */
export type CoachAccess = 'loading' | 'signed-out' | 'client' | 'locked' | 'error' | 'coach'

export function useCoachAccess(): CoachAccess {
  const hydrated = useHydrated()
  const { data: session, isLoading } = useSession()
  const coachQuery = useIsCoach(Boolean(session))
  const mfaQuery = useMfaStatus(Boolean(session))

  if (!hydrated || isLoading) return 'loading'
  if (!session) return 'signed-out'
  if (coachQuery.isPending) return 'loading'
  // An unanswered role check falls back to the client screens, which show no foreign data.
  if (coachQuery.data !== true) return 'client'
  // The last answer of this session counts, also when a later check fails: closing the screen
  // over a lost connection would throw away what the coach is typing.
  const mfa = mfaQuery.data
  if (!mfa) return mfaQuery.isFetching || mfaQuery.isPending ? 'loading' : 'error'
  return mfa.isAal2 && mfa.hasVerifiedFactor && !mfa.needsStepUp ? 'coach' : 'locked'
}
