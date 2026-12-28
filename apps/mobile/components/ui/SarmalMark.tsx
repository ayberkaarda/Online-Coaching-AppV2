// The Sarmal mark, react-native-svg version. One continuous stroke: an S that winds inward at
// both ends. Same drawing as the web component (the brand asset test compares the paths).

import Svg, { Path } from 'react-native-svg'

import { useTheme, type ColorToken } from '../../lib/theme'

export const SARMAL_MARK_PATH =
  'M23.72 11.32A3.32 3.32 0 0 0 25.91 8.2A4.2 4.2 0 0 0 21.71 4L10.87 4A5.16 5.16 0 0 0 5.91 7.74A5.16 5.16 0 0 0 9.44 14.12L22.56 17.88A5.16 5.16 0 0 1 26.09 24.26A5.16 5.16 0 0 1 21.13 28L10.29 28A4.2 4.2 0 0 1 6.09 23.8A3.32 3.32 0 0 1 8.28 20.68'

interface SarmalMarkProps {
  size?: number
  /** Colour token. On a brand fill use `brandContrast`. */
  color?: ColorToken
  /** Half stroke, for the empty state illustration only. */
  thin?: boolean
  /** Accessible name; without it the mark is decorative. */
  label?: string
}

export function SarmalMark({ size = 48, color = 'accent', thin = false, label }: SarmalMarkProps) {
  const theme = useTheme()
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessible={label !== undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={label === undefined}
      importantForAccessibility={label === undefined ? 'no-hide-descendants' : 'yes'}
    >
      <Path
        d={SARMAL_MARK_PATH}
        fill="none"
        stroke={theme.colors[color]}
        strokeWidth={thin ? 2 : 4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}
