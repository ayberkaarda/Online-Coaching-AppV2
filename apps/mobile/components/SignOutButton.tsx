// Signs out on this device only. The gate in `app/_layout.tsx` returns to the sign-in screen
// by itself once the session is gone.

import { useSignOutWithPush } from '../lib/push/usePush'
import { Button } from './ui'

export function SignOutButton() {
  const signOut = useSignOutWithPush()
  return (
    <Button
      title="Çıkış yap"
      variant="secondary"
      pending={signOut.isPending}
      onPress={() => signOut.mutate()}
      accessibilityLabel="Hesaptan çıkış yap"
    />
  )
}
