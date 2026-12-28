// The row of the design: icon, name, one or two lines of detail, trailing value or chevron.
// Rows are separated by space, not by boxes; `divided` adds a hairline for data lists.

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { useTheme, type ColorToken } from '../../lib/theme'
import { Icon, type IconName } from './Icon'
import { PressableScale } from './PressableScale'
import { Body, Mono } from './Text'

interface ListRowProps {
  title: string
  detail?: string | null
  icon?: IconName
  iconColor?: ColorToken
  /** Short value on the right (age, weight). Never truncated. */
  value?: string
  onPress?: () => void
  accessibilityLabel?: string
  accessibilityHint?: string
  /** A finished item: green check and quiet text. */
  done?: boolean
  divided?: boolean
  detailLines?: number
  /** Content under the detail line, e.g. a progress bar. */
  children?: ReactNode
}

export function ListRow({
  title,
  detail,
  icon,
  iconColor = 'textPrimary',
  value,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  done = false,
  divided = false,
  detailLines = 2,
  children,
}: ListRowProps) {
  const theme = useTheme()
  const content = (
    <>
      {done || icon ? (
        <View style={styles.icon}>
          <Icon
            name={done ? 'check' : (icon ?? 'check')}
            size={22}
            color={done ? theme.colors.success : theme.colors[iconColor]}
          />
        </View>
      ) : null}
      <View style={styles.text}>
        <Body variant={done ? 'body' : 'bodyStrong'} color={done ? 'textSecondary' : 'textPrimary'}>
          {title}
        </Body>
        {detail ? (
          <Body variant="bodySm" color="textSecondary" numberOfLines={detailLines}>
            {detail}
          </Body>
        ) : null}
        {children}
      </View>
      {value ? (
        <Mono variant="monoSm" color="textSecondary" style={styles.value}>
          {value}
        </Mono>
      ) : null}
      {onPress ? (
        <View style={styles.chevron}>
          <Icon name="chevron-right" size={20} color={theme.colors.textPrimary} />
        </View>
      ) : null}
    </>
  )

  const style = [styles.row, divided && { borderTopWidth: 1, borderTopColor: theme.colors.border }]

  if (!onPress) return <View style={style}>{content}</View>
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? [title, detail, value].filter((part) => part).join(', ')
      }
      accessibilityHint={accessibilityHint}
      style={style}
    >
      {content}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    minHeight: 48,
    paddingVertical: 12,
  },
  icon: { width: 24, paddingTop: 1, alignItems: 'center', flexShrink: 0 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  value: { flexShrink: 0, paddingTop: 2 },
  chevron: { alignSelf: 'center', flexShrink: 0 },
})
