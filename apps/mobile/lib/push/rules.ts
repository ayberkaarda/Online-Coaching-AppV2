// Push rules without React Native, tested with node.

export type PushStatus =
  /** No project id, or not a phone: nothing is asked, shown or sent. */
  | 'unavailable'
  /** Never asked. */
  | 'ask'
  | 'on'
  /** Turned off in the app. */
  | 'off'
  /** Refused in the system; only the phone's settings can change it. */
  | 'blocked'

/**
 * Where a tapped notification leads: a known screen, or the home screen of the role. `null` when
 * it was sent to another account that used this phone; a tap must not open someone else's chat.
 */
export function pushRoute(
  data: unknown,
  role: 'client' | 'coach',
  userId: string
): '/' | '/chat' | null {
  const { url, user_id: recipient } = (data ?? {}) as Record<string, unknown>
  if (recipient !== undefined && recipient !== userId) return null
  return url === '/chat' && role === 'client' ? '/chat' : '/'
}

/**
 * Removes the phone's token, then ends the session. The order matters: without a session the
 * row cannot be deleted. A dead network must not hold the sign-out, so the removal has a time
 * limit; what it could not remove is kept for later (`registration.ts`).
 */
export async function signOutInOrder(
  removeToken: () => Promise<void>,
  signOut: () => Promise<void>,
  limitMs = 3000
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs)
  })
  await Promise.race([removeToken().catch(() => undefined), limit])
  clearTimeout(timer)
  await signOut()
}
