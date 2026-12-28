'use client'

// React hata sınırı. Beklenmeyen render hatalarında uygulamanın tamamen çökmesini engeller.
// GÜVENLİK: hata detayı yalnızca geliştirme ortamında gösterilir.

import { Component, type ErrorInfo, type ReactNode } from 'react'

import { buttonOutline } from './controls'
import { logger } from '@/lib/logger'

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: (error: Error, reset: () => void) => ReactNode
  onError?: (error: Error, info: ErrorInfo) => void
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error(
      { err: { name: error.name, message: error.message }, componentStack: info.componentStack },
      'Bileşen hatası yakalandı'
    )
    this.props.onError?.(error, info)
  }

  private readonly reset = (): void => {
    this.setState({ error: null })
  }

  override render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children

    if (this.props.fallback) return this.props.fallback(error, this.reset)

    const isDev = process.env.NODE_ENV === 'development'

    return (
      <div role="alert" className="max-w-prose space-y-3 rounded-control bg-surface-sunken p-5">
        <h2 className="text-20 font-bold text-fg">Bir şeyler ters gitti</h2>
        <p className="text-base text-fg">
          Bu bölüm açılamadı. Yeniden dene; olmazsa sayfayı yenile.
        </p>
        {isDev ? (
          <pre className="overflow-x-auto font-mono text-sm text-fg-muted">{error.message}</pre>
        ) : null}
        <button type="button" onClick={this.reset} className={buttonOutline}>
          Yeniden dene
        </button>
      </div>
    )
  }
}
