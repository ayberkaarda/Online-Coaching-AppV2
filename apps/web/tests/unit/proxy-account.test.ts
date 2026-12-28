// The AI proxy: who may use it, and which refusals of the backend reach the user.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/env.server', () => ({
  getServerEnv: vi.fn(() => ({ AI_BACKEND_URL: 'http://ai.test', AI_BACKEND_API_KEY: 'k' })),
}))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabaseClient: vi.fn() }))
vi.mock('@/lib/api/ai-quota', () => ({
  checkAndConsumeAiQuota: vi.fn(() => ({ allowed: true })),
  aiQuotaExceededResponse: vi.fn(),
}))
vi.mock('@/lib/logger', () => {
  const silent = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    child: vi.fn((): typeof silent => silent),
  }
  return { logger: silent, createRequestLogger: vi.fn((): typeof silent => silent) }
})

import { checkAndConsumeAiQuota } from '@/lib/api/ai-quota'
import { handleAiProxy } from '@/lib/api/proxy'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { aiDietSchema } from '@repo/types/schemas'

import { accountQuery, type AccountResult } from './helpers/account-query'

const BODY = {
  age: 30,
  height_cm: 170,
  weight_kg: 70,
  gender: 'female',
  steps: 6500,
  goal: 'cut',
  user_prompt: 'veganım',
}

function setAccount(result?: AccountResult): void {
  vi.mocked(createServerSupabaseClient).mockReturnValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: '11111111-1111-4111-8111-111111111111' } },
        error: null,
      }),
    },
    from: accountQuery(result),
  } as unknown as ReturnType<typeof createServerSupabaseClient>)
}

async function send(body: unknown = BODY): Promise<{ status: number; code: string; text: string }> {
  const response = await handleAiProxy(
    new Request('http://localhost/api/ai/nutrition', {
      method: 'POST',
      headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    aiDietSchema,
    '/analyze/nutrition'
  )
  const text = await response.text()
  const json = JSON.parse(text) as { error?: { code: string } }
  return { status: response.status, code: json.error?.code ?? '', text }
}

function upstream(status: number, body: string): void {
  vi.mocked(fetch).mockResolvedValue(new Response(body, { status }))
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  setAccount()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('account check', () => {
  it.each<[string, AccountResult, number, string]>([
    [
      'a deactivated client',
      { data: { is_active: false }, error: null },
      403,
      'ACCOUNT_NOT_ALLOWED',
    ],
    ['a coach without the second factor', { data: null, error: null }, 403, 'ACCOUNT_NOT_ALLOWED'],
    ['a failed lookup', { data: null, error: { message: 'down' } }, 503, 'ACCOUNT_CHECK_FAILED'],
  ])('%s is refused without quota or backend use', async (_name, account, status, code) => {
    setAccount(account)
    expect(await send()).toMatchObject({ status, code })
    expect(checkAndConsumeAiQuota).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('an active account reaches the backend', async () => {
    upstream(200, '{"status":"success"}')
    expect((await send()).status).toBe(200)
  })
})

describe('refusals of the backend', () => {
  it.each(['no_food_left', 'minor_weight_loss'])('%s is shown with our own text', async (code) => {
    upstream(422, JSON.stringify({ error: { code, message: 'internal detail' } }))
    const result = await send()
    expect(result).toMatchObject({ status: 422, code: code.toUpperCase() })
    expect(result.text).not.toContain('internal detail')
  })

  it.each([
    ['an unknown code', 422, '{"error":{"code":"validation_error","message":"secret"}}'],
    ['an inherited object key', 422, '{"error":{"code":"constructor"}}'],
    ['a body that is no JSON', 422, '<html>secret</html>'],
    ['a known code with another status', 500, '{"error":{"code":"no_food_left"}}'],
  ])('%s stays masked', async (_name, status, body) => {
    upstream(status, body)
    const result = await send()
    expect(result).toMatchObject({ status: 502, code: 'AI_BACKEND_ERROR' })
    expect(result.text).not.toContain('secret')
  })

  it('a weight loss plan for a minor is refused before the backend', async () => {
    expect((await send({ ...BODY, age: 17 })).status).toBe(422)
    expect(fetch).not.toHaveBeenCalled()
  })
})
