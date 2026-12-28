import { PROGRESS_PHOTO_ANGLE_LABELS, type ProgressPhotoWithUrl } from '@repo/api-client'

import { formatDayMonth } from '@/lib/format'

/** "Ön açı, 27 Aralık" */
export function describePhoto(photo: ProgressPhotoWithUrl): string {
  return `${PROGRESS_PHOTO_ANGLE_LABELS[photo.angle]} açı, ${formatDayMonth(photo.taken_on)}`
}
