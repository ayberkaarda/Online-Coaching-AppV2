// Keeps the running workout on the phone. A set screen is in the background most of the time,
// and the system may close the app; without this the workout could never be finished, and only
// a finished workout (`ended_at`) counts as evidence for progression. One row per client: on a
// shared phone the workout of one account is neither shown to nor replaced by another.

import { getSyncDb } from '../sync/db'
import type { ActiveWorkout } from './session'

/** Creates the table when needed, so it has to run before the first save. */
export function loadActiveWorkout(clientId: string): ActiveWorkout | null {
  const db = getSyncDb()
  db.execSync(
    'CREATE TABLE IF NOT EXISTS active_workouts (client_id TEXT PRIMARY KEY, data TEXT NOT NULL);'
  )
  const row = db.getFirstSync<{ data: string }>(
    'SELECT data FROM active_workouts WHERE client_id = ?;',
    clientId
  )
  if (!row) return null
  try {
    return JSON.parse(row.data) as ActiveWorkout
  } catch {
    return null
  }
}

export function saveActiveWorkout(clientId: string, workout: ActiveWorkout | null): void {
  const db = getSyncDb()
  if (workout) {
    db.runSync(
      'INSERT OR REPLACE INTO active_workouts (client_id, data) VALUES (?, ?);',
      clientId,
      JSON.stringify(workout)
    )
  } else {
    db.runSync('DELETE FROM active_workouts WHERE client_id = ?;', clientId)
  }
}
