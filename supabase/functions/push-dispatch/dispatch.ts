// Pure parts of the push function, kept free of Deno APIs so they run in the unit tests.

export type PushKind = 'message' | 'notification'

export interface PushRequest {
  userId: string
  kind: PushKind
}

export interface ExpoMessage {
  to: string
  title: string
  body: string
  sound: 'default'
  channelId: 'default'
  /** `user_id` lets the app ignore a tap when someone else is signed in by then. */
  data: { url: string; user_id: string }
}

/** Expo accepts at most 100 messages per request. */
export const EXPO_BATCH_SIZE = 100

// The text is generic on purpose: message content never reaches the push provider.
const TEXT: Record<PushKind, { body: string; url: string }> = {
  message: { body: 'Yeni bir mesajın var.', url: '/chat' },
  notification: { body: 'Yeni bir bildirimin var.', url: '/' },
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseRequest(value: unknown): PushRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const { user_id: userId, kind } = value as Record<string, unknown>
  if (typeof userId !== 'string' || !UUID.test(userId)) return null
  if (kind !== 'message' && kind !== 'notification') return null
  return { userId, kind }
}

export function buildMessages(
  tokens: readonly string[],
  { userId, kind }: PushRequest
): ExpoMessage[] {
  const { body, url } = TEXT[kind]
  return tokens.map((to) => ({
    to,
    title: 'Sarmal',
    body,
    sound: 'default',
    channelId: 'default',
    data: { url, user_id: userId },
  }))
}

export interface TicketResult {
  /** Tokens of uninstalled apps, to be deleted. */
  dead: string[]
  /** Other error codes. The provider reports them inside a successful response. */
  errors: string[]
}

/** The provider answers with one ticket per message, in order. */
export function readTickets(tokens: readonly string[], response: unknown): TicketResult {
  const tickets = (response as { data?: unknown } | null)?.data
  if (!Array.isArray(tickets)) return { dead: [], errors: ['InvalidResponse'] }
  const result: TicketResult = { dead: [], errors: [] }
  tokens.forEach((token, index) => {
    const ticket = tickets[index] as
      { status?: string; details?: { error?: string } } | null | undefined
    if (ticket?.status === 'ok') return
    const code = ticket?.details?.error ?? 'Unknown'
    if (code === 'DeviceNotRegistered') result.dead.push(token)
    else result.errors.push(code)
  })
  return result
}

/** Compares every character, so the response time does not reveal how much matched. */
export function secretsMatch(actual: string | null, expected: string): boolean {
  if (!actual || expected === '' || actual.length !== expected.length) return false
  let difference = 0
  for (let i = 0; i < expected.length; i++) {
    difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  }
  return difference === 0
}
