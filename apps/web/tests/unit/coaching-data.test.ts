import { describe, expect, it } from 'vitest'

import { buildSuggestions } from '@repo/api-client/hooks/useProgression'
import { normalizeVideoUrl, type PlanExerciseRow } from '@repo/api-client/hooks/useWorkoutSession'
import { MAX_UPLOAD_BYTES, prepareImageUpload } from '@repo/api-client/upload-validation'
import type { WorkoutLog } from '@repo/types'

const planRow = (overrides: Partial<PlanExerciseRow> = {}): PlanExerciseRow => ({
  id: 'p1',
  day: 'Pazartesi',
  position: 0,
  raw_line: '1. Squat - 3x8',
  name: 'Squat',
  target_sets: 3,
  target_reps: 8,
  target_weight_kg: null,
  video_url: null,
  target_rpe: null,
  target_percent_1rm: null,
  ...overrides,
})

const logs = (name: string, day = '2026-01-05'): WorkoutLog[] =>
  [0, 1, 2].map((index) => ({
    id: `${name}-${day}-${index}`,
    client_id: 'c1',
    client_mutation_id: null,
    completed_at: null,
    created_at: `${day}T10:0${index}:00Z`,
    exercise_name: name,
    plan_exercise_id: null,
    reps: 8,
    rir: null,
    rpe: 7,
    session_id: 's1',
    set_number: index + 1,
    set_type: 'working',
    superset_group: null,
    updated_at: `${day}T10:0${index}:00Z`,
    weight_kg: 60,
  }))

describe('buildSuggestions', () => {
  it('matches exercises regardless of case, including Turkish letters', () => {
    const result = buildSuggestions(
      [planRow({ name: 'İP ÇEKİŞ' }), planRow({ id: 'p2', name: 'Bench' })],
      logs('ip çekiş'),
      []
    )
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ exerciseName: 'İP ÇEKİŞ', toWeightKg: 62.5 })
  })

  it('lists an exercise once even when it is planned on two days', () => {
    const plan = [planRow(), planRow({ id: 'p2', day: 'Cuma' })]
    expect(buildSuggestions(plan, logs('Squat'), [])).toHaveLength(1)
  })

  it('hides a decided suggestion until there is newer evidence', () => {
    // PostgREST returns another timestamp format than the one that was sent.
    const decisions = [{ exercise_name: 'squat', evidence_at: '2026-01-05T10:02:00+00:00' }]
    expect(buildSuggestions([planRow()], logs('Squat'), decisions)).toHaveLength(0)
    expect(buildSuggestions([planRow()], logs('Squat', '2026-01-08'), decisions)).toHaveLength(1)
  })

  it('hides an increase the plan already asks for', () => {
    expect(buildSuggestions([planRow({ target_weight_kg: 62.5 })], logs('Squat'), [])).toEqual([])
    expect(buildSuggestions([planRow({ target_weight_kg: 60 })], logs('Squat'), [])).toHaveLength(1)
  })

  it('skips rows that are not exercises', () => {
    expect(buildSuggestions([planRow({ name: null })], logs('Squat'), [])).toEqual([])
  })
})

describe('normalizeVideoUrl', () => {
  it('trims a link and clears an empty one', () => {
    expect(normalizeVideoUrl(' https://youtu.be/abc ')).toBe('https://youtu.be/abc')
    expect(normalizeVideoUrl('  ')).toBeNull()
  })

  it.each([
    'http://a.b',
    'javascript:alert(1)',
    'https://a b',
    'https://',
    `https://${'a'.repeat(500)}`,
  ])('rejects %s', (value) => {
    expect(() => normalizeVideoUrl(value)).toThrow('https://')
  })
})

describe('prepareImageUpload with raw bytes', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

  it('accepts an image and sends only its own bytes', async () => {
    const padded = new Uint8Array([9, 9, ...png, 9])
    const view = padded.subarray(2, 2 + png.length)
    const result = await prepareImageUpload({ bytes: view, mimeType: 'image/png' })
    expect(result).toMatchObject({ mime: 'image/png', extension: 'png' })
    expect(new Uint8Array(result.body as ArrayBuffer)).toEqual(png)
  })

  it('rejects wrong content, empty and oversized images', async () => {
    await expect(prepareImageUpload({ bytes: png, mimeType: 'image/jpeg' })).rejects.toMatchObject({
      code: 'CONTENT_MISMATCH',
    })
    await expect(
      prepareImageUpload({ bytes: new Uint8Array(), mimeType: 'image/png' })
    ).rejects.toMatchObject({ code: 'EMPTY' })
    await expect(
      prepareImageUpload({ bytes: new Uint8Array(MAX_UPLOAD_BYTES + 1), mimeType: 'image/png' })
    ).rejects.toMatchObject({ code: 'TOO_LARGE' })
  })
})
