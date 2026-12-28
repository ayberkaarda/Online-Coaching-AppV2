'use client'

// Error boundary of the routes. Security: the raw message is shown in development only.

import Link from 'next/link'
import { useEffect, type JSX } from 'react'

import { MessagePage } from '@/components/MessagePage'
import { buttonOutline, buttonPrimary } from '@/components/ui/controls'
import { logger } from '@/lib/logger'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}): JSX.Element {
  useEffect(() => {
    logger.error({ err: error, digest: error.digest }, 'Sayfa hatası')
  }, [error])

  return (
    <MessagePage
      alert
      title="Bir şeyler ters gitti"
      actions={
        <>
          <button type="button" onClick={reset} className={buttonPrimary}>
            Yeniden dene
          </button>
          <Link href="/" className={buttonOutline}>
            Ana sayfaya dön
          </Link>
        </>
      }
    >
      <p>Bu sayfa açılamadı. Yeniden dene; sorun sürerse biraz sonra tekrar gel.</p>
      {process.env.NODE_ENV === 'development' ? (
        <pre className="overflow-auto rounded-control border border-danger bg-surface p-3 text-sm text-danger">
          {error.message}
        </pre>
      ) : null}
      {error.digest ? <p className="text-sm">Hata kodu: {error.digest}</p> : null}
    </MessagePage>
  )
}
