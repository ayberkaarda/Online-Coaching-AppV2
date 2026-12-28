// Single source of the visual identity: the "Sıra" palette (ADR-0033).
//
// Platform independent on purpose: plain `#RRGGBB` strings only. No shadows, `rgba()`,
// `calc()`, units or Tailwind class names. Mobile repeats the same values in
// `apps/mobile/lib/palette.ts` (guarded by the palette parity test) and
// `tailwind.config.ts` turns them into CSS variables.
//
// One blue family, two jobs:
//   brandSurface / brandContrast  filled areas: primary button, selected row, rail, own message
//   accent                        text, icons and thin strokes
//   accentSoft                    quiet tinted area behind normal text
// In the light theme the fill and the stroke are the same blue. In the dark theme they
// cannot be: text needs a light blue, a white label needs a deep one. Never fill a control
// with `accent`, or the dark theme shows two brands.
//
// Neutrals are warm (R >= G >= B). Colour is never the only signal; pair it with an icon or
// a word. The contrast matrix is enforced in `tests/unit/design-tokens.test.ts`.

export const tokens = {
  light: {
    /** Paper. */
    bg: '#FCFCFA',
    /** Card. Separated by a 1px `border`, never by a shadow. */
    surface: '#FFFFFF',
    /** Input, table stripe, nested area. */
    surfaceSunken: '#F0F0EB',
    /** Modal, popover, sheet. */
    surfaceRaised: '#FFFFFF',
    /** Decorative divider only, not held to 3:1. */
    border: '#DCDCD4',
    /** Input and checkbox outline, at least 3:1 on every surface (WCAG 1.4.11). */
    borderControl: '#7A7A70',
    textPrimary: '#171714',
    textSecondary: '#595954',
    accent: '#2438D8',
    /** Text on a solid `accent` or status fill. */
    accentContrast: '#FFFFFF',
    /** Brand blue as a filled area. */
    brandSurface: '#2438D8',
    /** Text and icons on `brandSurface`. */
    brandContrast: '#FFFFFF',
    /** Tinted area: today's row, rest timer. Carries textPrimary, textSecondary and accent. */
    accentSoft: '#DDE1FB',
    success: '#1B7340',
    warning: '#855600',
    danger: '#BE1D2C',
    info: '#0A6580',
    /** Same as accent; 2px ring with a 2px offset. */
    focusRing: '#2438D8',
  },
  dark: {
    bg: '#161615',
    /** Elevation is a lighter step, not a shadow. */
    surface: '#1F1F1D',
    surfaceSunken: '#0F0F0E',
    surfaceRaised: '#2A2A27',
    border: '#3A3A36',
    borderControl: '#85857C',
    textPrimary: '#F1F1EC',
    textSecondary: '#B1B1A9',
    /** Light stop of the brand blue. Text, icons and thin strokes only. */
    accent: '#9DB2FF',
    accentContrast: '#161615',
    /** Deep stop: white label at 5.4:1 and still 3:1 against page and card. */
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

export type ThemeName = keyof typeof tokens
export type TokenName = keyof (typeof tokens)['light']
