// Stands in for the router in tests of screens that keep their state in the query string. The
// real `next/link` needs a mounted app router before it calls `onNavigate`.

import { useSyncExternalStore } from 'react'
import type { ComponentProps, JSX, MouseEvent } from 'react'

const listeners = new Set<() => void>()
let isPatched = false

function notifyAll(): void {
  for (const notify of listeners) notify()
}

function subscribe(notify: () => void): () => void {
  if (!isPatched) {
    isPatched = true
    for (const method of ['pushState', 'replaceState'] as const) {
      const original = window.history[method].bind(window.history)
      window.history[method] = (...args) => {
        original(...args)
        notifyAll()
      }
    }
    window.addEventListener('popstate', notifyAll)
  }
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

export const navigationStub = {
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  usePathname: () => useSyncExternalStore(subscribe, () => window.location.pathname),
}

type LinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  href: string
  onNavigate?: (event: { preventDefault: () => void }) => void
}

/** Counts the visits that were left to the router. */
export const routerVisits: string[] = []

export function LinkStub({ href, onNavigate, ...rest }: LinkProps): JSX.Element {
  function handleClick(event: MouseEvent): void {
    event.preventDefault()
    let isHandled = false
    onNavigate?.({ preventDefault: () => (isHandled = true) })
    if (!isHandled) routerVisits.push(href)
  }
  return <a href={href} onClick={handleClick} {...rest} />
}
