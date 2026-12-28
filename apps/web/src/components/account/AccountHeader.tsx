'use client'

import { User } from 'lucide-react'
import type { ChangeEvent, JSX } from 'react'
import { useState } from 'react'

import { useUploadAvatar, type ProfileWithAvatar } from '@repo/api-client'
import { ALLOWED_IMAGE_MIME, validateImageFile } from '@repo/api-client/upload-validation'

import { buttonOutline } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

/** Who is signed in, with the photo and the way to change it. */
export function AccountHeader({
  profile,
  email,
}: {
  profile: ProfileWithAvatar
  email: string | undefined
}): JSX.Element {
  const uploadAvatar = useUploadAvatar()
  const [problem, setProblem] = useState<string | null>(null)

  async function handleChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    // Size, type and content are checked as soon as the file is picked.
    const result = await validateImageFile(file)
    input.value = ''
    setProblem(result.ok ? null : result.message)
    if (result.ok) uploadAvatar.mutate({ userId: profile.id, file })
  }

  return (
    <header className="pb-7">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-sunken">
          {/* The address is signed and expires. Without one an icon stands in for the photo. */}
          {profile.avatarSignedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatarSignedUrl}
              alt={`${profile.full_name} profil fotoğrafı`}
              className="h-full w-full object-cover"
            />
          ) : (
            <User aria-hidden="true" className="h-9 w-9 text-fg-muted" />
          )}
        </div>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="text-31 leading-tight font-extrabold break-words text-fg">
            {profile.full_name?.trim() || 'Hesap'}
          </h1>
          {email ? <p className="mt-1 text-base break-all text-fg-muted">{email}</p> : null}
        </div>
        <div>
          <input
            id="avatar-file"
            type="file"
            accept={ALLOWED_IMAGE_MIME.join(',')}
            aria-label="Profil fotoğrafı yükle"
            aria-describedby={problem ? 'avatar-file-error' : undefined}
            onChange={(event) => void handleChange(event)}
            disabled={uploadAvatar.isPending}
            className="peer sr-only"
          />
          <label
            htmlFor="avatar-file"
            className={cn(
              buttonOutline,
              'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring peer-disabled:pointer-events-none peer-disabled:opacity-50'
            )}
          >
            {uploadAvatar.isPending ? 'Yükleniyor' : 'Fotoğrafı değiştir'}
          </label>
        </div>
      </div>
      {problem ? (
        <p id="avatar-file-error" role="alert" className="mt-3 text-sm font-bold text-danger">
          {problem}
        </p>
      ) : null}
    </header>
  )
}
