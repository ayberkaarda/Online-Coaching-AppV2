import { vi } from 'vitest'

export interface AccountResult {
  data: { is_active: boolean } | null
  error: { message: string } | null
}

/** Stands in for `from('profiles').select().eq().maybeSingle()`, the account check of the proxy. */
export function accountQuery(
  result: AccountResult = { data: { is_active: true }, error: null }
): ReturnType<typeof vi.fn> {
  return vi.fn(() => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => result }) }),
  }))
}
