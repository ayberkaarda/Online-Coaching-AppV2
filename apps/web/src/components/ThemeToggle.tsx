'use client'

// The light and dark switch.

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import type { JSX } from 'react'

import { useHydrated } from '@/lib/use-hydrated'

export interface ThemeSwitch {
  /** false until hydration is over; the theme is unknown before that. */
  mounted: boolean
  isDark: boolean
  toggle: () => void
}

export function useThemeSwitch(): ThemeSwitch {
  const { theme, setTheme, systemTheme } = useTheme()
  const mounted = useHydrated()
  // useTheme() `string | undefined` döner; 'system' seçiliyse gerçek temayı çöz.
  const currentTheme: string | undefined = theme === 'system' ? systemTheme : theme
  const isDark = currentTheme === 'dark'

  return { mounted, isDark, toggle: () => setTheme(isDark ? 'light' : 'dark') }
}

/** Theme button of the pages without a menu. Keeps its place until the theme is known. */
export function ThemeToggle(): JSX.Element {
  const { mounted, isDark, toggle } = useThemeSwitch()
  if (!mounted) return <span className="h-11 w-11" />

  const label = isDark ? 'Açık temaya geç' : 'Koyu temaya geç'
  const Icon = isDark ? Sun : Moon
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-control text-fg-muted transition-colors duration-fast hover:bg-surface-sunken hover:text-fg"
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  )
}
