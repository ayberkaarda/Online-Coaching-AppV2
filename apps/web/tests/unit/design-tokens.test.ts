// Görsel kimlik token'larının sözleşme testi: "Sıra" kimliği (ADR-0033).
//
// NEDEN axe DEĞİL: axe-core'un `color-contrast` kuralı jsdom'da ÇALIŞMAZ. Kural gerçek
// layout ve boyama (getComputedStyle üzerinden çözülmüş efektif zemin rengi, örtüşen
// katmanlar, opaklık) gerektirir; jsdom bunları üretmediği için axe kuralı otomatik olarak
// "incomplete" durumuna düşer ve sessizce hiçbir şey doğrulamaz. Bunun yerine kontrastı
// WCAG 2.1'in bağıl parlaklık formülüyle token değerleri üzerinde hesaplıyoruz: hem
// güvenilir, hem de gerçek kaynağı (tokens.ts) test ediyor — DOM'a düşmüş bir kopyasını değil.
//
// Kontrast oranı = (L1 + 0.05) / (L2 + 0.05), L = 0.2126R + 0.7152G + 0.0722B
// (sRGB kanalları doğrusallaştırılmış hâlde). Kaynak: WCAG 2.1 §1.4.3 / §1.4.11.

import { describe, expect, it } from 'vitest'

import { tokens } from '@/design/tokens'

import { hexToRgbChannels } from '../../tailwind.config'

import type { ThemeName, TokenName } from '@/design/tokens'

const TOKEN_NAMES: TokenName[] = [
  'bg',
  'surface',
  'surfaceSunken',
  'surfaceRaised',
  'border',
  'borderControl',
  'textPrimary',
  'textSecondary',
  'accent',
  'accentContrast',
  'brandSurface',
  'brandContrast',
  'accentSoft',
  'success',
  'warning',
  'danger',
  'info',
  'focusRing',
]

const THEMES: ThemeName[] = ['light', 'dark']

const HEX6 = /^#[0-9A-Fa-f]{6}$/

function channels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ]
}

/** HSL hue in degrees. */
function hueOf(hex: string): number {
  const [r, g, b] = channels(hex)
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  if (delta === 0) return 0
  const sector = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return (sector * 60 + 360) % 360
}

function linearize(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex)
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

describe('kontrast yardımcısı (formülün kendisi doğrulanır)', () => {
  it('siyah/beyaz için 21:1 verir', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 2)
  })

  it('aynı renk için 1:1 verir ve simetriktir', () => {
    expect(contrastRatio('#2438D8', '#2438D8')).toBeCloseTo(1, 5)
    expect(contrastRatio('#161615', '#FCFCFA')).toBeCloseTo(contrastRatio('#FCFCFA', '#161615'), 10)
  })

  it('bilinen bir referans değeri yeniden üretir (WCAG örneği)', () => {
    // #777777 beyaz üstünde 4.48:1 — AA eşiğini kıl payı geçemeyen klasik örnek.
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2)
  })
})

describe('tokens.ts sözleşmesi', () => {
  it('light ve dark olmak üzere tam olarak iki değer seti içerir', () => {
    expect(Object.keys(tokens).sort()).toEqual(['dark', 'light'])
  })

  it.each(THEMES)('%s setinde 18 semantik anahtarın tamamı tanımlı', (theme) => {
    expect(Object.keys(tokens[theme]).sort()).toEqual([...TOKEN_NAMES].sort())
  })

  it.each(THEMES)('%s setindeki her değer düz #RRGGBB hex string', (theme) => {
    for (const name of TOKEN_NAMES) {
      const value: string = tokens[theme][name]
      expect(typeof value, `${theme}.${name} string olmalı`).toBe('string')
      expect(value, `${theme}.${name} = ${value}`).toMatch(HEX6)
    }
  })

  it("web'e özgü hiçbir değer sızmamış (rgba/var/calc/px/Tailwind sınıf adı yok)", () => {
    // HEX6 deseni bunları zaten dışlar; bu test niyeti açıkça kayda geçirir ve
    // regresyonda hangi kuralın kırıldığını okunur bir mesajla söyler.
    const forbidden = ['rgba(', 'rgb(', 'hsl(', 'var(', 'calc(', 'px', 'rem', ' ', 'bg-', 'text-']
    for (const theme of THEMES) {
      for (const name of TOKEN_NAMES) {
        const value: string = tokens[theme][name]
        for (const needle of forbidden) {
          expect(value.includes(needle), `${theme}.${name} "${needle}" içeremez`).toBe(false)
        }
      }
    }
  })

  it('Sıra çekirdek renkleri birebir korunuyor', () => {
    expect(tokens.light.bg).toBe('#FCFCFA')
    expect(tokens.dark.bg).toBe('#161615')
    expect(tokens.light.brandSurface).toBe('#2438D8')
    expect(tokens.dark.brandSurface).toBe('#425AEB')
    expect(tokens.light.accent).toBe('#2438D8')
    expect(tokens.dark.accent).toBe('#9DB2FF')
    expect(tokens.light.info).toBe('#0A6580')
    expect(tokens.dark.info).toBe('#66C8E0')
  })

  it('marka tek mavi ailedir: dolgu, vurgu ve açık vurgu aynı ton aralığında', () => {
    // 225-240 degrees is blue; past 245 it reads as violet, which the identity rules out.
    for (const theme of THEMES) {
      for (const name of ['brandSurface', 'accent', 'accentSoft'] as const) {
        const hue = hueOf(tokens[theme][name])
        expect(hue, `${theme}.${name} tonu ${hue.toFixed(0)}`).toBeGreaterThanOrEqual(225)
        expect(hue, `${theme}.${name} tonu ${hue.toFixed(0)}`).toBeLessThanOrEqual(240)
      }
    }
  })

  it('accentContrast ve focusRing sözleşmesi korunuyor (focusRing = accent)', () => {
    for (const theme of THEMES) {
      expect(tokens[theme].focusRing).toBe(tokens[theme].accent)
    }
    expect(tokens.light.accentContrast).toBe('#FFFFFF')
    expect(tokens.dark.accentContrast).toBe(tokens.dark.bg)
  })

  it('nötrler saf gri değil, sıcak gridir (R ≥ G ≥ B ve R > B)', () => {
    const neutrals = [
      'bg',
      'surfaceSunken',
      'border',
      'borderControl',
      'textPrimary',
      'textSecondary',
    ] as const
    for (const theme of THEMES) {
      for (const name of neutrals) {
        const [r, g, b] = channels(tokens[theme][name])
        expect(r >= g && g >= b && r > b, `${theme}.${name} sıcak olmalı`).toBe(true)
      }
    }
  })

  it('eski marka renkleri (morlar ve Kor) hiçbir token değerinde yok', () => {
    // Hex parçalı yazılıyor ki ratchet script'inin ham-hex sayacı bu dosyayı
    // yanlış pozitif olarak saymasın (ADR-0018: grep tabanlı sayaç).
    const legacy = ['#8b' + '5cf6', '#5b' + '48d9', '#a7' + '9bff', '#b63d0b', '#ff8a4c']
    for (const theme of THEMES) {
      for (const name of TOKEN_NAMES) {
        expect(legacy).not.toContain(tokens[theme][name].toLowerCase())
      }
    }
  })
})

// ── Kontrast matrisi (ADR-0033) ───────────────────────────────────────────────
// Açık temada metin token'ları bg / surface (= surfaceRaised) / surfaceSunken üstünde;
// koyu temada bg / surface / surfaceSunken / surfaceRaised üstünde ölçülür. Beklenen
// değerler ADR-0033'te yayımlanan matristir (2 ondalığa yuvarlanmış).
const GROUNDS: Record<ThemeName, TokenName[]> = {
  light: ['bg', 'surface', 'surfaceSunken'],
  dark: ['bg', 'surface', 'surfaceSunken', 'surfaceRaised'],
}

const MATRIX: Record<ThemeName, Partial<Record<TokenName, number[]>>> = {
  light: {
    textPrimary: [17.49, 17.96, 15.71],
    textSecondary: [6.86, 7.04, 6.16],
    accent: [7.77, 7.98, 6.98],
    focusRing: [7.77, 7.98, 6.98],
    success: [5.72, 5.88, 5.14],
    warning: [6.14, 6.31, 5.52],
    danger: [6.01, 6.17, 5.4],
    info: [6.42, 6.59, 5.77],
    borderControl: [4.22, 4.33, 3.79],
    brandSurface: [7.77, 7.98, 6.98],
  },
  dark: {
    textPrimary: [15.98, 14.57, 16.93, 12.7],
    textSecondary: [8.39, 7.65, 8.89, 6.67],
    accent: [8.83, 8.05, 9.36, 7.02],
    focusRing: [8.83, 8.05, 9.36, 7.02],
    success: [9.13, 8.33, 9.67, 7.26],
    warning: [9.34, 8.52, 9.89, 7.42],
    danger: [8.3, 7.56, 8.79, 6.59],
    info: [9.4, 8.57, 9.96, 7.47],
    borderControl: [4.87, 4.44, 5.15, 3.87],
    brandSurface: [3.36, 3.06, 3.56, 2.67],
  },
}

const TEXT_TOKENS: TokenName[] = [
  'textPrimary',
  'textSecondary',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
]

describe('kontrast matrisi — her metin token her yüzeyde AA, her kontrol sınırı 3:1', () => {
  for (const theme of THEMES) {
    describe(`${theme} teması`, () => {
      for (const [fg, expected] of Object.entries(MATRIX[theme]) as [TokenName, number[]][]) {
        it(`${fg} yayımlanan matrisi yeniden üretir`, () => {
          GROUNDS[theme].forEach((ground, i) => {
            const ratio = contrastRatio(tokens[theme][fg], tokens[theme][ground])
            // Yayımlanan değerler 2 ondalığa yuvarlanmıştır; ±0.006 yuvarlama payıdır.
            expect(
              Math.abs(ratio - (expected[i] ?? Number.NaN)),
              `${theme}: ${fg} / ${ground} = ${ratio.toFixed(3)} (beklenen ${expected[i]})`
            ).toBeLessThanOrEqual(0.006)
          })
        })
      }

      it.each(TEXT_TOKENS)('%s her yüzeyde ≥ 4.5:1', (fg) => {
        for (const ground of GROUNDS[theme]) {
          const ratio = contrastRatio(tokens[theme][fg], tokens[theme][ground])
          expect(ratio, `${theme}: ${fg} / ${ground} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
            4.5
          )
        }
      })

      it('borderControl ve focusRing her yüzeyde ≥ 3:1 (WCAG 1.4.11)', () => {
        for (const ground of GROUNDS[theme]) {
          for (const fg of ['borderControl', 'focusRing'] as const) {
            expect(contrastRatio(tokens[theme][fg], tokens[theme][ground])).toBeGreaterThanOrEqual(
              3
            )
          }
        }
      })

      it('gövde metni zeminde AAA (≥ 7:1)', () => {
        expect(contrastRatio(tokens[theme].textPrimary, tokens[theme].bg)).toBeGreaterThanOrEqual(7)
      })

      it('accentContrast vurgu dolgusu üstünde ≥ 4.5:1', () => {
        expect(
          contrastRatio(tokens[theme].accentContrast, tokens[theme].accent)
        ).toBeGreaterThanOrEqual(4.5)
      })
    })
  }

  it('accentContrast / accent yayımlanan değerleri tutar (7.98 / 8.83)', () => {
    expect(contrastRatio(tokens.light.accentContrast, tokens.light.accent)).toBeCloseTo(7.98, 2)
    expect(contrastRatio(tokens.dark.accentContrast, tokens.dark.accent)).toBeCloseTo(8.835, 2)
  })

  it('dolgu üstü metin: beyaz/success 5.88, beyaz/danger 6.17 (açık tema)', () => {
    expect(contrastRatio('#FFFFFF', tokens.light.success)).toBeCloseTo(5.88, 2)
    expect(contrastRatio('#FFFFFF', tokens.light.danger)).toBeCloseTo(6.17, 2)
  })

  it('dolu marka öğesi: etiketi ≥ 4.5:1, kendisi sayfa ve kart üstünde ≥ 3:1', () => {
    expect(contrastRatio(tokens.light.brandContrast, tokens.light.brandSurface)).toBeCloseTo(
      7.98,
      2
    )
    expect(contrastRatio(tokens.dark.brandContrast, tokens.dark.brandSurface)).toBeCloseTo(5.39, 2)
    for (const theme of THEMES) {
      const t = tokens[theme]
      expect(contrastRatio(t.brandContrast, t.brandSurface)).toBeGreaterThanOrEqual(4.5)
      for (const ground of ['bg', 'surface', 'surfaceSunken'] as const) {
        const ratio = contrastRatio(t.brandSurface, t[ground])
        expect(
          ratio,
          `${theme}: brandSurface / ${ground} = ${ratio.toFixed(2)}`
        ).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('accentSoft üstünde metin ve vurgu ≥ 4.5:1', () => {
    for (const theme of THEMES) {
      for (const fg of TEXT_TOKENS) {
        const ratio = contrastRatio(tokens[theme][fg], tokens[theme].accentSoft)
        expect(ratio, `${theme}: ${fg} / accentSoft = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
          4.5
        )
      }
    }
  })

  it('durum dolguları üstündeki `text-surface` iki temada da ≥ 4.5:1', () => {
    for (const theme of THEMES) {
      for (const fill of ['success', 'warning', 'danger', 'info'] as const) {
        const ratio = contrastRatio(tokens[theme].surface, tokens[theme][fill])
        expect(ratio, `${theme}: surface / ${fill} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(
          4.5
        )
      }
    }
  })

  it('koyu temada yükselme açılmayla verilir (sunken < bg < surface < raised)', () => {
    const l = (name: TokenName): number => relativeLuminance(tokens.dark[name])
    expect(l('surfaceSunken')).toBeLessThan(l('bg'))
    expect(l('bg')).toBeLessThan(l('surface'))
    expect(l('surface')).toBeLessThan(l('surfaceRaised'))
  })

  it('açık temada sunken zeminden koyudur; kart ve raised beyazdır', () => {
    const l = (name: TokenName): number => relativeLuminance(tokens.light[name])
    expect(l('surfaceSunken')).toBeLessThan(l('bg'))
    expect(tokens.light.surface).toBe('#FFFFFF')
    expect(tokens.light.surfaceRaised).toBe('#FFFFFF')
  })
})

describe('hexToRgbChannels — Tailwind <alpha-value> köprüsü', () => {
  it("hex'i boşlukla ayrılmış ham RGB kanallarına çevirir", () => {
    expect(hexToRgbChannels('#2438D8')).toBe('36 56 216')
    expect(hexToRgbChannels('#FCFCFA')).toBe('252 252 250')
    expect(hexToRgbChannels('#161615')).toBe('22 22 21')
    expect(hexToRgbChannels('#000000')).toBe('0 0 0')
    expect(hexToRgbChannels('#FFFFFF')).toBe('255 255 255')
  })

  it('küçük harfli hex de kabul edilir', () => {
    expect(hexToRgbChannels('#9db2ff')).toBe('157 178 255')
  })

  it('çıktı rgb() SARMALAYICISI içermez — aksi hâlde opaklık değiştiricileri sessizce bozulur', () => {
    for (const theme of THEMES) {
      for (const name of TOKEN_NAMES) {
        const value = hexToRgbChannels(tokens[theme][name])
        expect(value).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/)
      }
    }
  })

  it('geçersiz girdide sessizce geçmez, hata fırlatır', () => {
    expect(() => hexToRgbChannels('#FFF')).toThrow()
    expect(() => hexToRgbChannels('rgb(0 0 0)')).toThrow()
    expect(() => hexToRgbChannels('#GGGGGG')).toThrow()
  })
})
