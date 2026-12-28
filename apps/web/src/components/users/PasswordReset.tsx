'use client'

// Sends the client a link for a new password. The coach never sees the link.

import type { JSX } from 'react'
import { useState } from 'react'

import { useCoachResetClientPassword } from '@repo/api-client'
import type { Profile } from '@repo/types'

import { buttonOutline, buttonPrimary } from '@/components/ui'
import { nameOf } from '@/lib/coach/clients'

export function PasswordReset({ profile }: { profile: Profile }): JSX.Element {
  const reset = useCoachResetClientPassword()
  const [isConfirming, setIsConfirming] = useState(false)

  return (
    <section aria-labelledby="password-reset-title" className="space-y-3">
      <h2 id="password-reset-title" className="text-20 font-bold text-fg">
        Şifre
      </h2>
      <p className="max-w-prose text-base text-fg">
        Danışan şifresini unuttuysa ona yenileme bağlantısı gönder. Bağlantı yalnızca danışanın
        e-postasına gider, sen görmezsin.
      </p>
      {isConfirming ? (
        <div className="space-y-3 rounded-control bg-surface-sunken p-4">
          <p className="text-base font-bold [overflow-wrap:anywhere] text-fg">
            {nameOf(profile)} için bağlantı {profile.email} adresine gönderilsin mi?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                reset.mutate({ clientId: profile.id }, { onSuccess: () => setIsConfirming(false) })
              }
              disabled={reset.isPending}
              aria-busy={reset.isPending}
              className={buttonPrimary}
            >
              {reset.isPending ? 'Gönderiliyor' : 'Evet, gönder'}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirming(false)}
              disabled={reset.isPending}
              className={buttonOutline}
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setIsConfirming(true)} className={buttonOutline}>
          Şifre yenileme bağlantısı gönder
        </button>
      )}
    </section>
  )
}
