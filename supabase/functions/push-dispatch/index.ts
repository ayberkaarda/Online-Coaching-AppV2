// Sends a push notification to every device of one user.
// Called by the `dispatch_push` database trigger; see docs/ops/push-notifications.md.

import {
  buildMessages,
  EXPO_BATCH_SIZE,
  parseRequest,
  readTickets,
  secretsMatch,
} from './dispatch.ts'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'

const secret = Deno.env.get('PUSH_DISPATCH_SECRET') ?? ''
const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const tokensUrl = `${Deno.env.get('SUPABASE_URL')}/rest/v1/device_push_tokens`
const dbHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  if (!secretsMatch(request.headers.get('x-push-secret'), secret)) {
    return new Response(null, { status: 401 })
  }

  const job = parseRequest(await request.json().catch(() => null))
  if (!job) return new Response(null, { status: 400 })

  const rows = await fetch(`${tokensUrl}?select=token&user_id=eq.${job.userId}`, {
    headers: dbHeaders,
  })
  if (!rows.ok) {
    console.error('push-dispatch: reading tokens failed', rows.status)
    return new Response(null, { status: 502 })
  }
  const tokens = ((await rows.json()) as { token: string }[]).map((row) => row.token)

  let failed = false
  for (let start = 0; start < tokens.length; start += EXPO_BATCH_SIZE) {
    const batch = tokens.slice(start, start + EXPO_BATCH_SIZE)
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {}),
      },
      body: JSON.stringify(buildMessages(batch, job.kind)),
    })
    if (!response.ok) {
      console.error('push-dispatch: provider answered', response.status)
      failed = true
      continue
    }
    const { dead, errors } = readTickets(batch, await response.json().catch(() => null))
    if (errors.length > 0) {
      console.error('push-dispatch: not delivered', errors.join(', '))
      failed = true
    }
    for (const token of dead) {
      await fetch(`${tokensUrl}?token=eq.${encodeURIComponent(token)}`, {
        method: 'DELETE',
        headers: dbHeaders,
      })
    }
  }

  return new Response(null, { status: failed ? 502 : 204 })
})
