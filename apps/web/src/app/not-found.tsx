import Link from 'next/link'
import type { JSX } from 'react'

import { MessagePage } from '@/components/MessagePage'
import { buttonPrimary } from '@/components/ui/controls'

export default function NotFound(): JSX.Element {
  return (
    <MessagePage
      title="Bu sayfa yok"
      actions={
        <Link href="/" className={buttonPrimary}>
          Ana sayfaya dön
        </Link>
      }
    >
      <p>Bağlantı eski ya da eksik olabilir.</p>
    </MessagePage>
  )
}
