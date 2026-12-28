'use client'

// Account deletion (right to erasure), for the account page and for passive clients.
//
// Two real steps. The first button deletes nothing, it only opens the second step. There the
// phrase has to be typed exactly before the last button works. This check prevents accidents, it
// is not a security boundary: the server checks the phrase again.
//
// The phrase contains a dotted capital İ. It is trimmed and compared as it is, never case folded.

import { useRouter } from 'next/navigation'
import type { JSX } from 'react'
import { useState } from 'react'

import { DELETE_ACCOUNT_CONFIRMATION, useDeleteAccount } from '@repo/api-client'

import { AccountSection } from '@/components/account/AccountSection'
import { buttonDanger, buttonDangerFilled, buttonOutline, field } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

export function DeleteAccount(): JSX.Element {
  const router = useRouter()
  const deleteAccount = useDeleteAccount()
  const [isArmed, setIsArmed] = useState(false)
  const [confirmation, setConfirmation] = useState('')

  const isPhraseCorrect = confirmation.trim() === DELETE_ACCOUNT_CONFIRMATION
  const canSubmit = isPhraseCorrect && !deleteAccount.isPending

  function handleDelete(): void {
    if (!canSubmit) return
    deleteAccount.mutate(
      { confirmation: confirmation.trim() },
      // The session is gone and the hook has cleared the cache.
      { onSuccess: () => router.replace('/login') }
    )
  }

  return (
    <AccountSection headingId="delete-account-heading" title="Hesabımı sil">
      <p className="text-base text-fg">
        <strong>Bunun geri dönüşü yok.</strong> Profilin, antrenman ve beslenme programların,
        antrenman ve öğün kayıtların, günlük takiplerin, ölçümlerin, form ve ilerleme fotoğrafların,
        koçunla bütün yazışmaların ve bildirimlerin kalıcı olarak silinir. Hiçbiri kurtarılamaz.
      </p>

      {!isArmed ? (
        <button type="button" onClick={() => setIsArmed(true)} className={cn(buttonDanger, 'mt-4')}>
          Hesabımı sil
        </button>
      ) : (
        <div className="mt-5 space-y-3">
          <label htmlFor="delete-confirmation" className="block text-base font-bold text-fg">
            Onaylamak için kutuya <span className="text-danger">{DELETE_ACCOUNT_CONFIRMATION}</span>{' '}
            yaz
          </label>
          <input
            id="delete-confirmation"
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            // Automatic capitals and corrections can break the Turkish İ of a correct phrase.
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="delete-confirmation-hint"
            className={cn(field, 'max-w-sm')}
          />
          <p id="delete-confirmation-hint" className="text-sm text-fg-muted">
            {isPhraseCorrect
              ? 'Metin doğru. Düğmeye bastığında hesabın kalıcı olarak silinir.'
              : 'Düğme, bu metni aynen yazınca açılır.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={handleDelete}
              disabled={!canSubmit}
              aria-busy={deleteAccount.isPending}
              className={buttonDangerFilled}
            >
              {deleteAccount.isPending ? 'Siliniyor' : 'Hesabımı kalıcı olarak sil'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsArmed(false)
                setConfirmation('')
              }}
              disabled={deleteAccount.isPending}
              className={buttonOutline}
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}
    </AccountSection>
  )
}
