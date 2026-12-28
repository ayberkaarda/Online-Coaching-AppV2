// Sending a form check on a bad connection: a retry must not create a second form or leave
// body photos behind. The fake server keeps rows and files, so the tests check the outcome.

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  abandonFormSubmission,
  createFormSubmission,
  useSubmitFormCheck,
} from '@repo/api-client/hooks/useFormChecks'

import { asSupabaseClient, createHookWrapper } from './test-utils'

vi.mock('@repo/api-client/upload-validation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@repo/api-client/upload-validation')>()),
  prepareImageUpload: vi.fn(async (body: unknown) => ({
    body,
    mime: 'image/jpeg',
    extension: 'jpg',
  })),
}))

/** Contents the fake server refuses. */
let refused: unknown[]
vi.mock('@repo/api-client/stored-image', () => ({
  useVerifyStoredImage: () => async (_bucket: string, path: string) => {
    if (!refused.includes(files.get(path))) return
    files.delete(path)
    throw new Error('refused')
  },
}))

const CLIENT = '22222222-2222-2222-2222-222222222222'
const LOST = { message: 'network', code: '' }

let files: Map<string, unknown>
let rows: Map<string, Record<string, unknown>>
/** Fails a step: before the server did anything, or after it (only the answer is lost). */
let fail: Partial<Record<'back' | 'insert', 'before' | 'after'>>
let submission: ReturnType<typeof createFormSubmission>

const supabase = asSupabaseClient({
  rpc: async () => ({ error: null }),
  storage: {
    from: () => ({
      upload: async (path: string, body: unknown) => {
        if (fail.back && String(body).startsWith('back')) return { error: LOST }
        if (files.has(path)) return { error: { message: 'Duplicate' } }
        files.set(path, body)
        return { error: null }
      },
      remove: async (paths: string[]) => {
        for (const path of paths) files.delete(path)
        return { error: null }
      },
    }),
  },
  from: () => ({
    insert: (row: Record<string, unknown>) => {
      const run = async () => {
        if (fail.insert === 'before') return { data: null, error: LOST }
        const id = String(row.id)
        if (rows.has(id)) return { data: null, error: { message: 'duplicate key', code: '23505' } }
        rows.set(id, { status: 'pending', ...row })
        return fail.insert === 'after' ? { data: null, error: LOST } : { data: row, error: null }
      }
      return { select: () => ({ single: run }) }
    },
    update: (change: Record<string, unknown>) => ({
      eq: (_column: string, id: string) => ({
        eq: () => ({
          eq: (_status: string, status: string) => ({
            select: () => ({
              maybeSingle: async () => {
                if (rows.get(id)?.status !== status) return { data: null, error: null }
                rows.set(id, { ...rows.get(id), ...change })
                return { data: rows.get(id), error: null }
              },
            }),
          }),
        }),
      }),
    }),
    select: () => ({
      eq: (_column: string, id: string) => ({
        maybeSingle: async () => ({ data: rows.get(id) ?? null, error: null }),
      }),
    }),
  }),
})

function setup() {
  const { Wrapper } = createHookWrapper({ supabaseClient: supabase })
  const { result } = renderHook(() => useSubmitFormCheck(), { wrapper: Wrapper })
  return async (over: { weight?: number; front?: string; back?: string | null } = {}) => {
    const back = over.back === undefined ? 'back-1' : over.back
    let ok = true
    await act(async () => {
      await result.current
        .mutateAsync({
          submission,
          clientId: CLIENT,
          currentWeight: over.weight ?? 80,
          frontFile: (over.front ?? 'front-1') as never,
          backFile: (back ?? undefined) as never,
        })
        .catch(() => {
          ok = false
        })
    })
    return ok
  }
}

beforeEach(() => {
  files = new Map()
  rows = new Map()
  fail = {}
  refused = []
  submission = createFormSubmission()
})

describe('useSubmitFormCheck with one submission', () => {
  it('writes one form and two photos when the first answer was lost', async () => {
    const send = setup()
    fail = { insert: 'after' }
    expect(await send()).toBe(false)
    fail = {}
    expect(await send()).toBe(true)
    expect([...rows.keys()]).toEqual([submission.id])
    expect(files.size).toBe(2)
  })

  it('keeps corrections made between two attempts', async () => {
    const send = setup()
    fail = { insert: 'after' }
    await send()
    fail = {}
    expect(await send({ weight: 81.5, front: 'front-2', back: null })).toBe(true)
    const row = rows.get(submission.id)
    expect(row).toMatchObject({ current_weight: 81.5, back_pose_path: null })
    // The new front photo took the place of the old one; the removed back photo is gone.
    expect([...files.entries()]).toEqual([[row?.front_pose_path, 'front-2']])
  })

  it('leaves a form alone that the coach has answered meanwhile', async () => {
    const send = setup()
    fail = { insert: 'after' }
    await send()
    fail = {}
    const answered = { ...rows.get(submission.id), status: 'reviewed' }
    rows.set(submission.id, answered)
    const before = [...files.entries()]
    expect(await send({ weight: 90, front: 'front-2', back: null })).toBe(true)
    expect(rows.get(submission.id)).toEqual(answered)
    expect([...files.entries()]).toEqual(before)
  })

  it('leaves no extra photo behind when only the second upload failed', async () => {
    const send = setup()
    fail = { back: 'before' }
    expect(await send()).toBe(false)
    expect(files.size).toBe(1)
    fail = {}
    expect(await send()).toBe(true)
    expect(files.size).toBe(2)
  })

  it('writes no form with a photo the server refused', async () => {
    const send = setup()
    refused = ['back-1']
    expect(await send()).toBe(false)
    expect(rows.size).toBe(0)
    expect(await send({ back: 'back-2' })).toBe(true)
    expect([...files.values()].sort()).toEqual(['back-2', 'front-1'])
  })

  it('stores every photo under the folder prefix the storage policy asks for', async () => {
    await setup()()
    for (const path of files.keys()) {
      expect(path).toMatch(new RegExp(`^poses/${CLIENT}-[0-9a-f-]{36}\\.jpg$`))
    }
  })
})

describe('abandonFormSubmission', () => {
  it('removes the photos of a form that never arrived', async () => {
    const send = setup()
    fail = { insert: 'before' }
    await send()
    expect(files.size).toBe(2)
    await abandonFormSubmission(supabase, submission)
    expect(files.size).toBe(0)
  })

  it('leaves the photos of a form that did arrive', async () => {
    const send = setup()
    fail = { insert: 'after' }
    await send()
    await abandonFormSubmission(supabase, submission)
    expect(files.size).toBe(2)

    // The same for one that was sent normally.
    submission = createFormSubmission()
    fail = {}
    await send()
    await abandonFormSubmission(supabase, submission)
    expect(files.size).toBe(4)
  })

  it('keeps only the photos of the row when a later attempt failed', async () => {
    const send = setup()
    fail = { insert: 'after' }
    await send()
    fail = { back: 'before' }
    expect(await send({ front: 'front-2' })).toBe(false)
    expect(files.size).toBe(3)
    await abandonFormSubmission(supabase, submission)
    expect([...files.values()].sort()).toEqual(['back-1', 'front-1'])
  })

  it('waits for a request that is still running and cleans up when it fails', async () => {
    const send = setup()
    fail = { insert: 'before' }
    const sending = send()
    await abandonFormSubmission(supabase, submission)
    expect(await sending).toBe(false)
    expect(files.size).toBe(0)
  })
})
