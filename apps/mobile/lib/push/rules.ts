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

/** Screens a notification may open. Anything else opens the home screen of the role. */
export function pushRoute(url: unknown, role: 'client' | 'coach'): '/' | '/chat' {
  return url === '/chat' && role === 'client' ? '/chat' : '/'
}

/**
 * Removes the phone's token, then ends the session. The order matters: without a session the
 * row can no longer be deleted, and the next person on this phone would get the messages of
 * the last one. A dead network must not hold the sign-out, so the removal has a time limit.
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
