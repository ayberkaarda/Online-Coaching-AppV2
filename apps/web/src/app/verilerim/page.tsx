'use client'

// The own activity record in full detail, hours and minutes included: this is the right of access
// (KVKK art. 11). It is on purpose not the same as the coach's summary, which knows days only.
// There is no role check, everyone reads their own rows (RLS: `user_id = auth.uid()`).

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { JSX } from 'react'
import { useEffect } from 'react'

import { useSession } from '@repo/api-client'

import { ActivityConsent } from '@/components/activity/ActivityConsent'
import { ClientActivityLog } from '@/components/activity/ClientActivityLog'
import { buttonQuiet } from '@/components/ui/controls'
import { useHydrated } from '@/lib/use-hydrated'

export default function VerilerimPage(): JSX.Element {
  const router = useRouter()
  const hydrated = useHydrated()
  const { data: session, isLoading: isSessionLoading } = useSession()

  useEffect(() => {
    if (isSessionLoading) return
    if (!session) router.replace('/login')
  }, [isSessionLoading, session, router])

  return (
    <main id="main-content" className="w-full max-w-4xl px-4 py-7 md:px-8 md:py-10">
      <Link href="/profile#aktivite-kaydi" className={`${buttonQuiet} -ml-4`}>
        <ArrowLeft aria-hidden="true" className="h-5 w-5" />
        Hesap
      </Link>
      <header className="mt-3 pb-7">
        <h1 className="text-31 leading-tight font-extrabold text-fg">Verilerim</h1>
        <p className="mt-2 max-w-prose text-base text-fg-muted">
          Uygulamadaki etkinliğinin tam kaydı, saati ve dakikasıyla. Kendi verine erişim hakkındır
          (KVKK m.11). Koçun aynı bilgiyi yalnızca gün olarak görür, saat ve dakika görmez.
        </p>
      </header>

      {hydrated && session ? (
        <>
          {/* First, so closing the record never needs a scroll past it. */}
          <ActivityConsent userId={session.user.id} />
          <ClientActivityLog userId={session.user.id} />
        </>
      ) : null}
    </main>
  )
}
