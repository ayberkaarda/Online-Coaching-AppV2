// Keeps "this phone gets the messages of this account" true on the server, also when the
// network is slow and people sign in and out. Without React Native, tested with node.
//
//   * Server calls run one after another, so a removal never overtakes a registration that is
//     still on its way.
//   * The token is written down BEFORE it is registered. Whatever happens to the answer, there
//     is a note of what may have to be removed.
//   * Letting go is local first: the token moves to a list of tokens to remove. It leaves that
//     list only when the server confirmed it. Until then the phone gives up the token itself,
//     so nothing reaches it, and the next session, of any account, tries the removal again.

const CURRENT_KEY = 'push.token'
const STALE_KEY = 'push.stale'

export interface PushBackend<Client> {
  storage: {
    get: (key: string) => Promise<string | null>
    set: (key: string, value: string) => Promise<void>
    remove: (key: string) => Promise<void>
  }
  /** Asks the system for this phone's token. */
  createToken: () => Promise<string>
  /** Gives the token up on the phone, without the server. */
  retire: () => Promise<void>
  /** Ties the token to the signed-in account; moves it when another account had it. */
  register: (client: Client, token: string) => Promise<void>
  /** Deletes the row of the signed-in account. False when it has none with this token. */
  remove: (client: Client, token: string) => Promise<boolean>
}

export interface PushRegistration<Client> {
  register: (client: Client) => Promise<void>
  /** Never fails and never waits longer than `forgetMs` for the server. */
  forget: (client: Client) => Promise<void>
  cleanUp: (client: Client) => Promise<void>
}

function queue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve()
  return (task) => {
    const run = tail.then(task)
    tail = run.catch(() => undefined)
    return run
  }
}

async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('push: no answer in time')), ms)
  })
  try {
    return await Promise.race([work, limit])
  } finally {
    clearTimeout(timer)
  }
}

export function createPushRegistration<Client>(
  backend: PushBackend<Client>,
  { callMs = 15_000, forgetMs = 2000 } = {}
): PushRegistration<Client> {
  const { storage } = backend
  const onServer = queue()
  const onPhone = queue()
  /** Grows with every `forget`; a registration that started before it is no longer wanted. */
  let era = 0

  async function readStale(): Promise<string[]> {
    const text = await storage.get(STALE_KEY)
    return text ? (JSON.parse(text) as string[]) : []
  }

  const writeStale = (tokens: string[]) =>
    tokens.length > 0 ? storage.set(STALE_KEY, JSON.stringify(tokens)) : storage.remove(STALE_KEY)

  const setAside = () =>
    onPhone(async () => {
      const token = await storage.get(CURRENT_KEY)
      if (!token) return
      await writeStale([...new Set([...(await readStale()), token])])
      await storage.remove(CURRENT_KEY)
    })

  const settled = (token: string) =>
    onPhone(async () => writeStale((await readStale()).filter((item) => item !== token)))

  async function removeStale(client: Client): Promise<void> {
    for (const token of await onPhone(readStale)) {
      if (!(await within(callMs, backend.remove(client, token)))) {
        // Not a row of this account. Only its owner may delete it, so take it over first.
        await within(callMs, backend.register(client, token))
        await within(callMs, backend.remove(client, token))
      }
      await settled(token)
    }
  }

  return {
    register(client) {
      const started = era
      return onServer(async () => {
        if (started !== era) return
        await removeStale(client).catch(() => undefined)
        const token = await within(callMs, backend.createToken())
        if (started !== era) return
        await onPhone(() => storage.set(CURRENT_KEY, token))
        // From here on `forget` finds the token and removes it after this call.
        if (started !== era) return
        await within(callMs, backend.register(client, token))
        if (started === era) await settled(token)
      })
    },

    async forget(client) {
      era += 1
      try {
        await setAside()
        const removed = onServer(async () => {
          await setAside()
          await removeStale(client)
        })
        await within(forgetMs, removed)
      } catch {
        await backend.retire().catch(() => undefined)
      }
    },

    cleanUp: (client) => onServer(() => removeStale(client)),
  }
}
