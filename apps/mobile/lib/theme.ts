// Mobile design tokens, "Sıra" identity (ADR-0033). Colours live in `lib/palette.ts` (pure
// module, compared with the web tokens by palette-parity.test.mts); radius, spacing, type and
// `useTheme` live here. Token names follow the web contract.

import { useColorScheme, type TextStyle, type ViewStyle } from 'react-native'

import { palette, type Colors, type ThemeName } from './palette'

export { palette, type ColorToken, type Colors, type ThemeName } from './palette'

// ── Radius: one corner for everything that holds content; same values as web ─
export const radius = {
  sm: 4,
  control: 6,
  card: 6,
  panel: 6,
  pill: 999,
} as const

// ── Boşluk ölçeği (4px ızgara — 4·8·12·16·24·32·48) ─────────────────────
// `xl` (20) mevcut ekran/kart düzenini korumak için tutulur; 4'ün katıdır.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const

// ── Type: Atkinson Hyperlegible Next everywhere. React Native picks a weight by family name,
// so every weight is its own key and must match `lib/fonts.ts`.
export const fontFamily = {
  displaySemibold: 'AtkinsonHyperlegibleNext_700Bold',
  displayBold: 'AtkinsonHyperlegibleNext_800ExtraBold',
  bodyRegular: 'AtkinsonHyperlegibleNext_400Regular',
  bodyMedium: 'AtkinsonHyperlegibleNext_600SemiBold',
  bodySemibold: 'AtkinsonHyperlegibleNext_700Bold',
  mono: 'AtkinsonHyperlegibleNext_600SemiBold',
} as const

/** Default figures are proportional; data needs equal widths or a counter jitters. */
const tabular: Pick<TextStyle, 'fontVariant'> = { fontVariant: ['tabular-nums'] }

// 1.25 scale: 12, 14, 16 (body), 20, 25, 31, 39, 49. Line height 1.5 for body, 1.15 for
// headings. `mono*` is the data role: same family, tabular figures.
export const typography = {
  displayXl: { fontFamily: fontFamily.displayBold, fontSize: 39, lineHeight: 45 },
  displayLg: { fontFamily: fontFamily.displayBold, fontSize: 31, lineHeight: 36 },
  displayMd: { fontFamily: fontFamily.displaySemibold, fontSize: 25, lineHeight: 29 },
  displaySm: { fontFamily: fontFamily.displaySemibold, fontSize: 20, lineHeight: 23 },
  bodyLg: { fontFamily: fontFamily.bodyRegular, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fontFamily.bodyRegular, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamily.bodyMedium, fontSize: 16, lineHeight: 24 },
  bodySm: { fontFamily: fontFamily.bodyRegular, fontSize: 14, lineHeight: 21 },
  label: { fontFamily: fontFamily.bodySemibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.72 },
  monoXl: { ...tabular, fontFamily: fontFamily.mono, fontSize: 49, lineHeight: 56 },
  monoLg: { ...tabular, fontFamily: fontFamily.mono, fontSize: 25, lineHeight: 29 },
  monoMd: { ...tabular, fontFamily: fontFamily.mono, fontSize: 16, lineHeight: 20 },
  monoSm: { ...tabular, fontFamily: fontFamily.mono, fontSize: 14, lineHeight: 18 },
} as const

export type TypographyVariant = keyof typeof typography

/** ≥31px display/sayaç metninde Dynamic Type tavanı. Gövde/UI'da tavan yok. */
export const DISPLAY_SCALE_THRESHOLD = 31
export const DISPLAY_MAX_FONT_SCALE = 1.5

// ── Shadow: none. Surfaces separate by colour and a 1px border in both themes. The key stays
// because components already read it.
const shadow: { raised: ViewStyle } = { raised: {} }

export interface Theme {
  name: ThemeName
  colors: Colors
  radius: typeof radius
  spacing: typeof spacing
  typography: typeof typography
  fontFamily: typeof fontFamily
  shadow: typeof shadow
}

/**
 * Aktif temayı `useColorScheme` üzerinden seçer (app.json `userInterfaceStyle: automatic`,
 * tema sistem tercihini izler). `null`/`undefined` → açık tema (kanonik referans).
 */
export function useTheme(): Theme {
  const scheme = useColorScheme()
  const name: ThemeName = scheme === 'dark' ? 'dark' : 'light'
  return {
    name,
    colors: palette[name],
    radius,
    spacing,
    typography,
    fontFamily,
    shadow,
  }
}
