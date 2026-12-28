// Which photos can be compared for a form check. A form carries front and back; the side view
// exists only among the client's progress photos. Every photo keeps its own date.

import type { FormCheckWithUrls } from '@repo/api-client/hooks/useFormChecks'
import type {
  ProgressPhotoAngle,
  ProgressPhotoWithUrl,
} from '@repo/api-client/hooks/useProgressPhotos'

export interface PosePhoto {
  /** null when the file exists but could not be signed. */
  url: string | null
  date: string
  weightKg: number | null
}

export interface PosePair {
  angle: ProgressPhotoAngle
  current: PosePhoto
  previous: PosePhoto | null
}

const FORM_FIELDS = {
  front: ['front_pose_path', 'frontPoseSignedUrl'],
  back: ['back_pose_path', 'backPoseSignedUrl'],
} as const

function formPhoto(form: FormCheckWithUrls, angle: 'front' | 'back'): PosePhoto | null {
  const [path, url] = FORM_FIELDS[angle]
  return form[path]
    ? { url: form[url], date: form.created_at, weightKg: form.current_weight }
    : null
}

export function buildPosePairs(
  form: FormCheckWithUrls,
  forms: readonly FormCheckWithUrls[],
  photos: readonly ProgressPhotoWithUrl[]
): PosePair[] {
  const older = forms
    .filter((item) => item.id !== form.id && item.created_at < form.created_at)
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const pairs: PosePair[] = []
  const addFormAngle = (angle: 'front' | 'back'): void => {
    const current = formPhoto(form, angle)
    if (!current) return
    const previous = older.map((item) => formPhoto(item, angle)).find((photo) => photo !== null)
    pairs.push({ angle, current, previous: previous ?? null })
  }

  addFormAngle('front')
  const [side, previousSide] = photos
    .filter((photo) => photo.angle === 'side')
    .slice()
    .sort((a, b) => b.taken_on.localeCompare(a.taken_on))
    .map((photo): PosePhoto => ({ url: photo.signedUrl, date: photo.taken_on, weightKg: null }))
  if (side) pairs.push({ angle: 'side', current: side, previous: previousSide ?? null })
  addFormAngle('back')
  return pairs
}
