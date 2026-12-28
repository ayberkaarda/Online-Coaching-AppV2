'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { JSX } from 'react'

import { mfaQueryKeys } from '@repo/api-client'

import { buttonPrimary } from '@/components/ui/controls'

/**
 * The coach screens stay closed until the second sign-in step could be checked. This asks the
 * query client, not the status hook: a new observer would repeat a failed check on its own, and
 * the page around it would swap this screen for the loader and back without end.
 */
export function MfaCheckFailed(): JSX.Element {
  const queryClient = useQueryClient()

  return (
    <main id="main-content" className="max-w-prose space-y-4 px-5 pt-5 md:px-8">
      <h1 className="text-31 font-extrabold text-fg">Doğrulama durumun okunamadı</h1>
      <p role="alert" className="text-base text-fg">
        İki adımlı doğrulaman kontrol edilemediği için danışan bilgileri açılmadı. Bağlantını
        kontrol edip yeniden dene.
      </p>
      <button
        type="button"
        onClick={() => void queryClient.refetchQueries({ queryKey: mfaQueryKeys.status() })}
        className={buttonPrimary}
      >
        Yeniden dene
      </button>
    </main>
  )
}
