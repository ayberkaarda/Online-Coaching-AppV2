'use client'

import Link from 'next/link'
import type { JSX, ReactNode } from 'react'

import { useSectionLink } from '@/lib/client/sections'

/** A link to a section of the home; it switches in place when the home is already open. */
export function SectionLink({
  href,
  className,
  label,
  children,
}: {
  href: string
  className?: string
  /** Needed when the link holds only an icon. */
  label?: string
  children: ReactNode
}): JSX.Element {
  const handleNavigate = useSectionLink()
  return (
    <Link
      href={href}
      aria-label={label}
      onNavigate={(event) => handleNavigate(href, event)}
      className={className}
    >
      {children}
    </Link>
  )
}
