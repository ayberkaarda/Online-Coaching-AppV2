// The Sarmal mark: one continuous stroke that reads as an S and winds inward at both ends
// ("sarmal" is Turkish for spiral). The arc tightens as it turns in: 5.16, 4.2, 3.32 units.
// 32 unit box, 4 unit stroke, so it is exactly 2px at 16px and one drawing covers every size.
//
// Static copies live in `public/brand/`, PNG sources in `scripts/brand/`; the brand asset
// test keeps the path identical in all of them (ADR-0033).

import type { JSX } from 'react'

export const SARMAL_MARK_PATH =
  'M23.72 11.32A3.32 3.32 0 0 0 25.91 8.2A4.2 4.2 0 0 0 21.71 4L10.87 4A5.16 5.16 0 0 0 5.91 7.74A5.16 5.16 0 0 0 9.44 14.12L22.56 17.88A5.16 5.16 0 0 1 26.09 24.26A5.16 5.16 0 0 1 21.13 28L10.29 28A4.2 4.2 0 0 1 6.09 23.8A3.32 3.32 0 0 1 8.28 20.68'

export interface SarmalMarkProps {
  /** Pixel size (square). */
  size?: number
  /** Half stroke, for the empty state illustration only. */
  thin?: boolean
  className?: string
  /** Makes the mark an accessible image; without it the mark is decorative. */
  title?: string
}

/** Drawn in `currentColor`; set the colour with a text class. */
export function SarmalMark({
  size = 24,
  thin = false,
  className,
  title,
}: SarmalMarkProps): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={thin ? 2 : 4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <path d={SARMAL_MARK_PATH} />
    </svg>
  )
}

export interface SarmalLogoProps {
  /** Wordmark font size in px. The mark follows it. */
  fontSize?: number
  className?: string
}

/** Mark and lowercase "sarmal" wordmark in one colour (800 weight, -2% tracking). */
export function SarmalLogo({ fontSize = 32, className }: SarmalLogoProps): JSX.Element {
  return (
    <span
      className={`inline-flex items-center font-extrabold text-accent ${className ?? ''}`}
      style={{
        fontSize,
        letterSpacing: '-0.02em',
        lineHeight: 1,
        gap: Math.round(fontSize * 0.2),
      }}
    >
      <SarmalMark size={fontSize} />
      <span>sarmal</span>
    </span>
  )
}
