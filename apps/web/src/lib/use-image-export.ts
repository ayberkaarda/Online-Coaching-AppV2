'use client'

import { useRef, type RefObject } from 'react'
import { toast } from 'sonner'

/** Saves the referenced element as a PNG named `kocluk_<name>.png`. */
export function useImageExport<T extends HTMLElement>(
  name: string
): { ref: RefObject<T | null>; download: () => void } {
  const ref = useRef<T | null>(null)

  async function capture(): Promise<void> {
    if (!ref.current) return
    try {
      // Loaded on demand: the package is large and most visits never need it.
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(ref.current, { backgroundColor: null, scale: 2 })
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = `kocluk_${name}.png`
      link.click()
    } catch {
      toast.error('Görsel oluşturulamadı. Lütfen tekrar deneyin.')
    }
  }

  return { ref, download: () => void capture() }
}
