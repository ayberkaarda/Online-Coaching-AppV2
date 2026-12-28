'use client'

import { Check } from 'lucide-react'
import Link from 'next/link'
import type { JSX } from 'react'

import { SarmalMark } from '@/components/brand/SarmalMark'
import { buttonOutline, buttonPrimary } from '@/components/ui'
import { KIND_LABELS } from '@/lib/coach/queue'
import type { FinishedItem } from '@/lib/coach/queue-session'

/** Nothing waits. The mark is the only decoration of the screen. */
export function QueueEmpty({ finished }: { finished: readonly FinishedItem[] }): JSX.Element {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <SarmalMark size={112} thin className="text-accent" />
      <div role="status" className="space-y-1">
        <h1 className="text-31 font-extrabold text-fg">Bekleyen iş kalmadı</h1>
        <p className="max-w-md text-base text-fg-muted">
          Yeni form, mesaj ya da onay gelince burada görünür.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/clients" className={buttonPrimary}>
          Danışanlara bak
        </Link>
        <Link href="/announcements" className={buttonOutline}>
          Duyuru yaz
        </Link>
      </div>
      {finished.length > 0 ? (
        <section aria-labelledby="queue-finished" className="w-full max-w-sm pt-4 text-left">
          <h2 id="queue-finished" className="pb-1 text-sm font-bold text-fg-muted">
            Az önce bitirdiklerin
          </h2>
          <ul>
            {finished.slice(0, 8).map((item) => (
              <li key={item.key} className="flex items-start gap-3 py-1.5 text-base">
                <Check aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">
                  {item.clientName}
                </span>
                <span className="text-fg-muted">{KIND_LABELS[item.kind]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
