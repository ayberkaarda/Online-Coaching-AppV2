'use client'

// The position is plain React state and must stay that way: the global reduced-motion rule cuts
// every transition short, and a transitioned position could freeze halfway and show a wrong
// comparison. `<input type="range">` brings the keyboard support. See progress-photos.test.tsx.

import { useState } from 'react'
import type { JSX } from 'react'

export interface BeforeAfterSliderProps {
  beforeUrl: string
  beforeAlt: string
  afterUrl: string
  afterAlt: string
}

export function BeforeAfterSlider({
  beforeUrl,
  beforeAlt,
  afterUrl,
  afterAlt,
}: BeforeAfterSliderProps): JSX.Element {
  // 0 = yalnızca "öncesi" görünür, 100 = yalnızca "sonrası" görünür.
  const [position, setPosition] = useState(50)

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-card border border-border">
        <img
          src={beforeUrl}
          alt={beforeAlt}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          data-testid="progress-photo-after-clip"
          className="absolute inset-0 h-full w-full overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={afterUrl}
            alt={afterAlt}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent"
          style={{ left: `${position}%` }}
        />
      </div>

      <label htmlFor="progress-photo-compare-slider" className="sr-only">
        Öncesi ve sonrası fotoğrafları karşılaştırma kaydırıcısı
      </label>
      <input
        id="progress-photo-compare-slider"
        data-testid="progress-photo-slider"
        type="range"
        min={0}
        max={100}
        step={1}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label="Öncesi ve sonrası fotoğrafları karşılaştırma kaydırıcısı"
        className="h-11 w-full accent-brand"
      />
    </div>
  )
}

export default BeforeAfterSlider
