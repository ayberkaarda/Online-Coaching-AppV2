'use client'

// Whether the signed-in client still has an active account. The database blocks a passive
// client's data (RLS `account_active_gate`); this only picks the screen. The own profile row
// stays readable for a passive client, so the answer is reliable.

import { useProfile, useSession } from '@repo/api-client'

export type ClientAccount = 'loading' | 'active' | 'passive'

export function useClientAccount(): ClientAccount {
  const { data: session } = useSession()
  const profileQuery = useProfile(session?.user.id)
  // A failed read opens the normal screens; they show no data the client may not see.
  if (profileQuery.isPending) return 'loading'
  return profileQuery.data?.role === 'client' && profileQuery.data.is_active === false
    ? 'passive'
    : 'active'
}
