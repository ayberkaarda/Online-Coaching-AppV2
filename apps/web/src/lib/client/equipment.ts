/** The exercise catalogue is English. Equipment without a label here is left out. */
const LABELS: Record<string, string> = {
  assisted: 'destekli',
  band: 'direnç bandı',
  barbell: 'halter',
  'body weight': 'vücut ağırlığı',
  cable: 'kablo',
  dumbbell: 'dambıl',
  'ez barbell': 'EZ bar',
  kettlebell: 'kettlebell',
  'leverage machine': 'makine',
  'medicine ball': 'sağlık topu',
  'olympic barbell': 'olimpik halter',
  'resistance band': 'direnç bandı',
  rope: 'halat',
  'sled machine': 'makine',
  'smith machine': 'Smith makinesi',
  'stability ball': 'pilates topu',
  'trap bar': 'trap bar',
  weighted: 'ek ağırlık',
}

export const equipmentLabel = (equipment: string | null | undefined): string | null =>
  LABELS[(equipment ?? '').trim().toLowerCase()] ?? null
