// Mobile palette, "Sıra" identity (ADR-0033). Pure module: it must not import react-native,
// so `node --test` can load it and compare it with the web tokens.
//
// Names and values match `apps/web/src/design/tokens.ts` one to one; palette-parity.test.mts
// enforces that. Fill controls with `brandSurface`; `accent` is for text, icons and strokes.

export const palette = {
  light: {
    bg: '#FCFCFA',
    surface: '#FFFFFF',
    surfaceSunken: '#F0F0EB',
    surfaceRaised: '#FFFFFF',
    border: '#DCDCD4',
    borderControl: '#7A7A70',
    textPrimary: '#171714',
    textSecondary: '#595954',
    accent: '#2438D8',
    accentContrast: '#FFFFFF',
    brandSurface: '#2438D8',
    brandContrast: '#FFFFFF',
    accentSoft: '#DDE1FB',
    success: '#1B7340',
    warning: '#855600',
    danger: '#BE1D2C',
    info: '#0A6580',
    focusRing: '#2438D8',
  },
  dark: {
    bg: '#161615',
    surface: '#1F1F1D',
    surfaceSunken: '#0F0F0E',
    surfaceRaised: '#2A2A27',
    border: '#3A3A36',
    borderControl: '#85857C',
    textPrimary: '#F1F1EC',
    textSecondary: '#B1B1A9',
    accent: '#9DB2FF',
    accentContrast: '#161615',
    brandSurface: '#425AEB',
    brandContrast: '#FFFFFF',
    accentSoft: '#262C4E',
    success: '#66CC8E',
    warning: '#E6B24A',
    danger: '#FF8F96',
    info: '#66C8E0',
    focusRing: '#9DB2FF',
  },
} as const

export type ThemeName = keyof typeof palette
export type ColorToken = keyof (typeof palette)['light']
/** Colour map of the active theme, token name to hex. */
export type Colors = Record<ColorToken, string>
