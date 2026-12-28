'use client'

// Sağ alt köşede sabit duran açık/koyu tema anahtarı.
// Hidrasyon uyuşmazlığını önlemek için mount olana kadar hiçbir şey render etmez.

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

export function ThemeToggle(): JSX.Element | null {
  const { mounted, isDark, toggle } = useThemeSwitch()

  if (!mounted) return null

  return (
    <button
      type="button"
      onClick={toggle}
      className="group fixed right-6 bottom-6 z-50 flex items-center justify-center rounded-full border border-border bg-surface-raised p-4 shadow-raised transition-colors duration-fast ease-standard"
      title="Temayı Değiştir"
      aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
    >
      {isDark ? (
        <Sun
          aria-hidden="true"
          className="h-6 w-6 transition-colors duration-base group-hover:text-accent"
        />
      ) : (
        <Moon
          aria-hidden="true"
          className="h-6 w-6 transition-colors duration-base group-hover:text-accent"
        />
      )}
    </button>
  )
}
