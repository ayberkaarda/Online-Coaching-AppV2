'use client'

import { useSyncExternalStore } from 'react'

const noSubscription = (): (() => void) => () => {}

/**
 * false on the server and while this component hydrates, true afterwards.
 *
 * The coach frame in the root layout asks for the session before a page under it has
 * hydrated. A page that renders the session straight away would then differ from its server
 * HTML, so such pages keep their loading state until this turns true.
 */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )
