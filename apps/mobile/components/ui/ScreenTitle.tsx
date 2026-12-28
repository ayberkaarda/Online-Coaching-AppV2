// Large left-aligned page title with an optional line above and one action on the right.

import type { ReactNode } from 'react'
import { View } from 'react-native'

import { Body, Heading } from './Text'

interface ScreenTitleProps {
  title: string
  overline?: string
  action?: ReactNode
}

export function ScreenTitle({ title, overline, action }: ScreenTitleProps) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {overline ? (
          <Body variant="bodySm" color="textSecondary">
            {overline}
          </Body>
        ) : null}
        <Heading variant="displayLg">{title}</Heading>
      </View>
      {/* The glyph lines up with the gutter; the 44 px target reaches past it. */}
      {action ? <View style={{ marginRight: -11 }}>{action}</View> : null}
    </View>
  )
}
