'use client'

import { useEffect, useState } from 'react'

/** The current time, refreshed once a minute, so ages and "today" stay right in an open tab. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
