// Text field: sunken ground, 3:1 border, focus ring in the accent. The label is also the
// accessible name, so a field is never announced by its placeholder.

import { useState } from 'react'
import { Platform, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native'

import { fontFamily, useTheme } from '../../lib/theme'
import { Icon, type IconName } from './Icon'
import { Body, Label } from './Text'

interface InputProps extends TextInputProps {
  label?: string
  error?: string | null
  /** Numbers use the tabular data style. */
  mono?: boolean
  /** Functional icon on the left. */
  leftIcon?: IconName
  /** Unit on the right, e.g. kg. */
  suffix?: string
  containerStyle?: ViewStyle
}

export function Input({
  label,
  error,
  mono = false,
  leftIcon,
  suffix,
  containerStyle,
  style,
  ...rest
}: InputProps) {
  const theme = useTheme()
  const [focused, setFocused] = useState(false)

  const borderColor = error
    ? theme.colors.danger
    : focused
      ? theme.colors.focusRing
      : theme.colors.borderControl

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? <Label>{label}</Label> : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderWidth: focused || error ? 2 : 1,
          // The thicker border is taken from the padding so the text does not move.
          paddingHorizontal: focused || error ? 13 : 14,
          borderColor,
          borderRadius: theme.radius.control,
          backgroundColor: theme.colors.surfaceSunken,
        }}
      >
        {leftIcon ? (
          <View style={{ marginRight: 10 }}>
            <Icon
              name={leftIcon}
              size={18}
              color={focused ? theme.colors.accent : theme.colors.textSecondary}
            />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          aria-invalid={error ? true : undefined}
          placeholderTextColor={theme.colors.textSecondary}
          selectionColor={theme.colors.accent}
          style={[
            {
              flex: 1,
              minWidth: 0,
              minHeight: focused || error ? 46 : 48,
              color: theme.colors.textPrimary,
              paddingVertical: 12,
              fontFamily: mono ? fontFamily.mono : fontFamily.bodyRegular,
              // The field draws its own focus ring.
              outlineStyle: 'solid',
              outlineWidth: 0,
              fontSize: 17,
            },
            style,
          ]}
          // Browsers give a textarea two rows; the phones start with one and grow.
          numberOfLines={Platform.OS === 'web' && rest.multiline ? 1 : undefined}
          {...rest}
          onFocus={(e) => {
            setFocused(true)
            rest.onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            rest.onBlur?.(e)
          }}
        />
        {suffix ? (
          <Body variant="bodySm" color="textSecondary" style={{ marginLeft: 8 }}>
            {suffix}
          </Body>
        ) : null}
      </View>
      {error ? (
        <Body variant="bodySm" color="danger" accessibilityRole="alert">
          {error}
        </Body>
      ) : null}
    </View>
  )
}
