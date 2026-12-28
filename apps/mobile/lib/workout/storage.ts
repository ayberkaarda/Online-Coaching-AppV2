// Keeps the running workout on the phone. A set screen is in the background most of the time,
// and the system may close the app; without this the workout could never be finished, and only
// a finished workout (`ended_at`) counts as evidence for progression. One row, own table:
// the outbox table is not touched.

import { getSyncDb } from '../sync/db'
import type { ActiveWorkout } from './session'

export function loadActiveWorkout(): ActiveWorkout | null {
  const db = getSyncDb()
  db.execSync(
    'CREATE TABLE IF NOT EXISTS active_workout (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);'
  )
  const row = db.getFirstSync<{ data: string }>('SELECT data FROM active_workout WHERE id = 1;')
  if (!row) return null
  try {
    return JSON.parse(row.data) as ActiveWorkout
  } catch {
    return null
  }
}

export function saveActiveWorkout(workout: ActiveWorkout | null): void {
  const db = getSyncDb()
  if (workout) {
    db.runSync(
      'INSERT OR REPLACE INTO active_workout (id, data) VALUES (1, ?);',
      JSON.stringify(workout)
    )
  } else {
    db.runSync('DELETE FROM active_workout WHERE id = 1;')
  }
}
