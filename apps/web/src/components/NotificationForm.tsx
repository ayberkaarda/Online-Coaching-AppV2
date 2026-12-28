'use client'

// The coach writes to one client or to all of them. Validation is `notificationSchema`.

import { zodResolver } from '@hookform/resolvers/zod'
import type { JSX } from 'react'
import { useController, useForm } from 'react-hook-form'

import { useSendNotification } from '@repo/api-client'
import type { Profile } from '@repo/types'
import { notificationSchema, type NotificationInput } from '@repo/types/schemas'

import { buttonPrimary, field, fieldLabel } from '@/components/ui'

export interface NotificationFormProps {
  clients: readonly Profile[]
  /**
   * Client that is chosen when the form opens; everybody without one. An id that is not in the
   * list chooses nobody, and the coach has to pick before anything can be sent.
   */
  initialTarget?: string
}

const MISSING_TARGET = 'Danışan bulunamadı. Kime gideceğini seç.'

export function NotificationForm({
  clients,
  initialTarget = 'all',
}: NotificationFormProps): JSX.Element {
  const sendNotification = useSendNotification()
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NotificationInput>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { target: initialTarget, title: '', message: '' },
  })

  // Controlled: when the chosen client leaves the list, the browser would silently move a plain
  // select to its first entry, and that is everybody.
  const { field: targetField } = useController({ control, name: 'target' })
  const recipients = clients.filter((client) => client.role !== 'coach')
  const isKnown = (target: string): boolean =>
    target === 'all' || recipients.some((client) => client.id === target)
  const isTargetMissing = !isKnown(targetField.value)

  const onSubmit = handleSubmit(async (values) => {
    if (!isKnown(values.target)) {
      setError('target', { message: MISSING_TARGET }, { shouldFocus: true })
      return
    }
    const clientIds =
      values.target === 'all' ? recipients.map((client) => client.id) : [values.target]
    try {
      await sendNotification.mutateAsync({
        clientIds,
        title: values.title,
        message: values.message,
      })
    } catch {
      // The hook already told the coach. The text stays for another try.
      return
    }
    reset({ target: 'all', title: '', message: '' })
  })

  const isSending = isSubmitting || sendNotification.isPending

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="notification-target" className={fieldLabel}>
          Kime
        </label>
        <select
          id="notification-target"
          {...targetField}
          aria-invalid={errors.target || isTargetMissing ? 'true' : 'false'}
          aria-describedby={
            errors.target || isTargetMissing ? 'notification-target-error' : undefined
          }
          className={field}
        >
          {isTargetMissing ? (
            <option value={targetField.value} disabled>
              Danışan seç
            </option>
          ) : null}
          <option value="all">Bütün danışanlar ({recipients.length})</option>
          {recipients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.full_name}
            </option>
          ))}
        </select>
        <FieldError
          id="notification-target-error"
          message={isTargetMissing ? MISSING_TARGET : errors.target?.message}
        />
      </div>
      <div>
        <label htmlFor="notification-title" className={fieldLabel}>
          Başlık
        </label>
        <input
          id="notification-title"
          type="text"
          {...register('title')}
          aria-invalid={errors.title ? 'true' : 'false'}
          aria-describedby={errors.title ? 'notification-title-error' : undefined}
          placeholder="Örn. Bayram programı"
          className={field}
        />
        <FieldError id="notification-title-error" message={errors.title?.message} />
      </div>
      <div>
        <label htmlFor="notification-message" className={fieldLabel}>
          Mesaj
        </label>
        <textarea
          id="notification-message"
          {...register('message')}
          aria-invalid={errors.message ? 'true' : 'false'}
          aria-describedby={errors.message ? 'notification-message-error' : undefined}
          className={`${field} field-sizing-content max-h-96 min-h-36`}
        />
        <FieldError id="notification-message-error" message={errors.message?.message} />
      </div>
      <button
        type="submit"
        disabled={isSending}
        aria-busy={isSending}
        className={`${buttonPrimary} max-sm:w-full`}
      >
        {isSending ? 'Gönderiliyor...' : 'Gönder'}
      </button>
    </form>
  )
}

function FieldError({
  id,
  message,
}: {
  id: string
  message: string | undefined
}): JSX.Element | null {
  return message ? (
    <p id={id} role="alert" className="mt-1 text-sm font-bold text-danger">
      {message}
    </p>
  ) : null
}
