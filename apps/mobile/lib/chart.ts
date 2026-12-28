// Geometry of the weight chart. Pure module, tested with node.

export interface ChartPoint {
  /** Day index from the start of the range. */
  day: number
  value: number
  date: string
}

export interface ChartScale {
  min: number
  max: number
  ticks: number[]
}

/** Points further apart than this are not joined: the line must not invent two empty weeks. */
export const MAX_JOIN_DAYS = 10

/** Round steps, and never less than a 2 kg span, so 300 g does not look like a cliff. */
export function weightScale(values: readonly number[]): ChartScale {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = Math.max(2, high - low)
  const middle = (low + high) / 2
  const step = [1, 2, 5, 10, 20, 50, 100].find((size) => span / size <= 3) ?? 200
  const min = Math.floor((middle - span / 2) / step) * step
  const max = Math.max(min + step, Math.ceil((middle + span / 2) / step) * step)
  const ticks: number[] = []
  for (let tick = min; tick <= max; tick += step) ticks.push(tick)
  return { min, max, ticks }
}

/** Splits the points where the gap is too long to draw a line across. */
export function joinSegments(points: readonly ChartPoint[]): ChartPoint[][] {
  const segments: ChartPoint[][] = []
  for (const point of points) {
    const current = segments.at(-1)
    const previous = current?.at(-1)
    if (current && previous && point.day - previous.day <= MAX_JOIN_DAYS) current.push(point)
    else segments.push([point])
  }
  return segments
}

export function nearestPoint(points: readonly ChartPoint[], day: number): ChartPoint | null {
  return points.reduce<ChartPoint | null>(
    (best, point) =>
      best === null || Math.abs(point.day - day) < Math.abs(best.day - day) ? point : best,
    null
  )
}
