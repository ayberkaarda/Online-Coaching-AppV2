'use client'

// Closes or reopens a client's access. The coach can always undo it, so one confirmation is
// enough.

import Link from 'next/link'
import type { JSX } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useSetClientActiveState } from '@repo/api-client'
import { ApiError } from '@repo/api-client/api/client'
import type { Profile } from '@repo/types'

import { buttonDanger, buttonOutline, buttonPrimary } from '@/components/ui'
import { nameOf } from '@/lib/coach/clients'

export function AccountState({ profile }: { profile: Profile }): JSX.Element {
  const setActive = useSetClientActiveState()
  const [isConfirming, setIsConfirming] = useState(false)
  const isActive = profile.is_active ?? true
  const { error } = setActive

  function toggle(): void {
    setActive.mutate(
      { client_id: profile.id, active: !isActive },
      {
        onSuccess: () => {
          setIsConfirming(false)
          toast.success(isActive ? 'Danışan pasifleştirildi.' : 'Danışan yeniden aktifleştirildi.')
        },
      }
    )
  }

  return (
    <section aria-labelledby="account-state-title" className="space-y-3">
      <h2 id="account-state-title" className="text-20 font-bold text-fg">
        Hesap durumu
      </h2>
      <p className="max-w-prose text-base text-fg">
        {isActive
          ? 'Hesap aktif. Pasifleştirirsen danışan giriş yapabilir ama verilerini göremez; yalnızca hesabını silebilir ya da çıkış yapabilir.'
          : 'Hesap pasif, danışan verilerini göremiyor. Yeniden aktifleştirince hepsine tekrar erişir.'}
      </p>

      {error ? (
        <div role="alert" className="space-y-1 text-base font-bold text-danger">
          <p>
            {ApiError.isApiError(error)
              ? error.message
              : 'İşlem gerçekleştirilemedi. Lütfen tekrar deneyin.'}
          </p>
          {ApiError.isApiError(error) && error.code === 'MFA_REQUIRED' ? (
            <Link href="/profile#guvenlik" className="inline-flex min-h-11 items-center underline">
              Güvenlik bölümüne git
            </Link>
          ) : null}
        </div>
      ) : null}

      {isConfirming ? (
        <div className="space-y-3 rounded-control bg-surface-sunken p-4">
          <p className="text-base font-bold [overflow-wrap:anywhere] text-fg">
            {isActive
              ? `${nameOf(profile)} pasifleştirilsin mi? Danışan artık verilerini göremeyecek.`
              : `${nameOf(profile)} yeniden aktifleştirilsin mi? Danışan tüm verisine yeniden erişecek.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggle}
              disabled={setActive.isPending}
              aria-busy={setActive.isPending}
              className={isActive ? buttonDanger : buttonPrimary}
            >
              {setActive.isPending
                ? 'İşleniyor'
                : isActive
                  ? 'Evet, pasifleştir'
                  : 'Evet, aktifleştir'}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirming(false)}
              disabled={setActive.isPending}
              className={buttonOutline}
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className={isActive ? buttonDanger : buttonPrimary}
        >
          {isActive ? 'Pasifleştir' : 'Yeniden aktifleştir'}
        </button>
      )}
    </section>
  )
}
