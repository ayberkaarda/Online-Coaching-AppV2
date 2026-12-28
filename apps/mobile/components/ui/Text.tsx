// Text primitives. One family (Atkinson Hyperlegible Next) on the token scale; colour always
// comes from the theme. Body text follows the system font size without a ceiling, large
// display text stops at 1.5.

import {
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native'

import {
  DISPLAY_MAX_FONT_SCALE,
  DISPLAY_SCALE_THRESHOLD,
  useTheme,
  type ColorToken,
  type TypographyVariant,
} from '../../lib/theme'

interface BaseProps extends RNTextProps {
  variant?: TypographyVariant
  /** Colour token; primary text when omitted. */
  color?: ColorToken
  style?: StyleProp<TextStyle>
}

function ThemedText({ variant = 'body', color = 'textPrimary', style, ...rest }: BaseProps) {
  const theme = useTheme()
  const spec = theme.typography[variant]
  const cap = spec.fontSize >= DISPLAY_SCALE_THRESHOLD ? DISPLAY_MAX_FONT_SCALE : undefined
  return (
    <RNText
      maxFontSizeMultiplier={cap}
      style={[spec, { color: theme.colors[color] }, style]}
      {...rest}
    />
  )
}

/** Page or section heading. */
export function Heading({ variant = 'displayMd', ...rest }: BaseProps) {
  return <ThemedText variant={variant} accessibilityRole="header" {...rest} />
}

export function Body({ variant = 'body', ...rest }: BaseProps) {
  return <ThemedText variant={variant} {...rest} />
}

/** Data with equal-width figures: kg, days, reps, counters. */
export function Mono({ variant = 'monoMd', ...rest }: BaseProps) {
  return <ThemedText variant={variant} {...rest} />
}

/** Field and column label, sentence case. */
export function Label({ variant = 'label', color = 'textSecondary', ...rest }: BaseProps) {
  return <ThemedText variant={variant} color={color} {...rest} />
}
