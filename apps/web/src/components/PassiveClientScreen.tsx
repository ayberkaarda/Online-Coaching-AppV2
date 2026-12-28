'use client'

// What a client sees after the coach has ended the service: an explanation, sign out and account
// deletion.
//
// This is a screen, not the boundary. The restrictive `account_active_gate` policy hides every
// table from a passive client except the own profile row. Deletion runs on the server and does not
// depend on it, so the right to erasure stays open (ADR-0025).

import { useRouter } from 'next/navigation'
import type { JSX } from 'react'

import { useSignOut } from '@repo/api-client'

import { DeleteAccount } from '@/components/account/DeleteAccount'
import { SarmalLogo } from '@/components/brand/SarmalMark'
import { buttonOutline } from '@/components/ui/controls'

export function PassiveClientScreen(): JSX.Element {
  const router = useRouter()
  const signOut = useSignOut()

  return (
    <main id="main-content" className="mx-auto w-full max-w-4xl px-4 py-7 md:px-8 md:py-10">
      <SarmalLogo fontSize={25} />
      <section aria-labelledby="passive-heading" className="mt-14 mb-14">
        <h1 id="passive-heading" className="text-31 leading-tight font-extrabold text-fg">
          Koçluk hizmetin sona erdi
        </h1>
        <p className="mt-2 max-w-prose text-base text-fg-muted">
          Yeniden başlamak için koçunla iletişime geç. Hesabın açık kalır ama verilerin
          görüntülenemez. İstersen çıkış yapabilir ya da hesabını kalıcı olarak silebilirsin.
        </p>
        <button
          type="button"
          onClick={() => signOut.mutate(undefined, { onSuccess: () => router.push('/login') })}
          disabled={signOut.isPending}
          className={`${buttonOutline} mt-5`}
        >
          {signOut.isPending ? 'Çıkış yapılıyor' : 'Çıkış yap'}
        </button>
      </section>
      <DeleteAccount />
    </main>
  )
}
