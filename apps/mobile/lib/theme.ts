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

// Six sizes: 44, 30, 21, 17 (body), 15, 13. Weight and colour separate the roles, not more
// sizes. `action` (19) is only for the one large button of a screen. `mono*` is the data
// role: same family, tabular figures.
export const typography = {
  displayXl: {
    fontFamily: fontFamily.displayBold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -0.66,
  },
  displayLg: {
    fontFamily: fontFamily.displayBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  displayMd: { fontFamily: fontFamily.displaySemibold, fontSize: 21, lineHeight: 27 },
  displaySm: { fontFamily: fontFamily.displaySemibold, fontSize: 17, lineHeight: 23 },
  action: { fontFamily: fontFamily.bodySemibold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fontFamily.bodyRegular, fontSize: 17, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamily.bodyMedium, fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontFamily: fontFamily.bodySemibold, fontSize: 17, lineHeight: 23 },
  bodySm: { fontFamily: fontFamily.bodyRegular, fontSize: 15, lineHeight: 21 },
  bodySmStrong: { fontFamily: fontFamily.bodySemibold, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fontFamily.bodyMedium, fontSize: 13, lineHeight: 18 },
  monoXl: {
    ...tabular,
    fontFamily: fontFamily.displayBold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -0.66,
  },
  monoLg: { ...tabular, fontFamily: fontFamily.displayBold, fontSize: 30, lineHeight: 36 },
  monoMd: { ...tabular, fontFamily: fontFamily.mono, fontSize: 17, lineHeight: 24 },
  monoSm: { ...tabular, fontFamily: fontFamily.mono, fontSize: 15, lineHeight: 20 },
} as const

export type TypographyVariant = keyof typeof typography

/** Large display text and counters stop growing at 1.5; body text has no ceiling. */
export const DISPLAY_SCALE_THRESHOLD = 30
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
