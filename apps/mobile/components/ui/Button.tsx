// Button. One filled button per screen; other actions use `secondary` or `ghost`. `onBrand`
// is the inverse for a brand-coloured block. Long labels wrap, the height grows.

import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'

import { useTheme, type Colors } from '../../lib/theme'
import { Icon, type IconName } from './Icon'
import { PressableScale } from './PressableScale'
import { Body } from './Text'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'onBrand'

interface ButtonProps {
  title: string
  onPress: () => void
  variant?: Variant
  /** `lg` (56) is for the main action of a screen. */
  size?: 'md' | 'lg'
  icon?: IconName
  disabled?: boolean
  pending?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}

function skinFor(
  variant: Variant,
  colors: Colors
): { bg: string; border: string; fg: keyof Colors } {
  switch (variant) {
    case 'primary':
      return { bg: colors.brandSurface, border: colors.brandSurface, fg: 'brandContrast' }
    case 'onBrand':
      return { bg: colors.brandContrast, border: colors.brandContrast, fg: 'brandSurface' }
    case 'danger':
      return { bg: colors.danger, border: colors.danger, fg: 'accentContrast' }
    case 'secondary':
      return { bg: colors.surface, border: colors.borderControl, fg: 'textPrimary' }
    case 'ghost':
      return { bg: 'transparent', border: 'transparent', fg: 'textPrimary' }
  }
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  pending = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const theme = useTheme()
  const isDisabled = disabled || pending
  const skin = skinFor(variant, theme.colors)

  return (
    <PressableScale
      withHaptic
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: pending }}
      style={[
        styles.base,
        size === 'lg' && styles.large,
        variant === 'ghost' && styles.ghost,
        {
          backgroundColor: skin.bg,
          borderColor: skin.border,
          borderRadius: theme.radius.control,
        },
        style,
        isDisabled && !pending && styles.disabled,
      ]}
    >
      {pending ? (
        <ActivityIndicator color={theme.colors[skin.fg]} size="small" />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20} color={theme.colors[skin.fg]} /> : null}
          <Body
            variant={size === 'lg' ? 'action' : 'bodyStrong'}
            color={skin.fg}
            style={styles.label}
          >
            {title}
          </Body>
        </>
      )}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  large: { minHeight: 56 },
  ghost: { minHeight: 44, paddingHorizontal: 0 },
  label: { textAlign: 'center', flexShrink: 1 },
  disabled: { opacity: 0.45 },
})
