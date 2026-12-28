'use client'

// Shown when the own profile cannot be read. For a coach that is normal until the second sign-in
// step is done: the MFA gate in the database hides every row, the profile too. The security
// section has to be here, it is the only way out.

import type { JSX } from 'react'
import { useEffect } from 'react'

import { describeError } from '@repo/api-client'

import { SecuritySection } from '@/components/security/SecuritySection'
import { buttonOutline } from '@/components/ui/controls'
import { useCoachAccess } from '@/lib/coach/access'
import { logger } from '@/lib/logger'

export function LockedAccount({
  error,
  onRetry,
}: {
  error: Error | null
  onRetry: () => void
}): JSX.Element {
  const access = useCoachAccess()
  const isClient = access === 'client'

  useEffect(() => {
    if (error) logger.warn({ err: error.message }, 'Profil okunamadı')
  }, [error])

  return (
    <>
      <header className="max-w-prose pb-7">
        <h1 className="text-31 leading-tight font-extrabold text-fg">
          {isClient ? 'Hesabın açılamadı' : 'Önce iki adımlı doğrulama'}
        </h1>
        <p role="alert" className="mt-2 text-base text-fg-muted">
          {isClient
            ? `Bilgilerin yüklenemedi. ${describeError(error)}`
            : 'Koç hesaplarında iki adımlı doğrulama zorunlu. Danışanların ve bilgilerin bu adımı tamamlayınca açılır.'}
        </p>
        {isClient ? (
          <button type="button" onClick={onRetry} className={`${buttonOutline} mt-4`}>
            Yeniden dene
          </button>
        ) : null}
      </header>
      <div id="guvenlik" className="scroll-mt-8">
        <SecuritySection />
      </div>
    </>
  )
}
