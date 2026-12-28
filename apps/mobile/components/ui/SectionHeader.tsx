// Section title in sentence case, with an optional short value or action on the right.

import type { ReactNode } from 'react'
import { View } from 'react-native'

import { Heading } from './Text'

interface SectionHeaderProps {
  title: string
  trailing?: ReactNode
}

export function SectionHeader({ title, trailing }: SectionHeaderProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: 12,
        rowGap: 4,
      }}
    >
      <Heading variant="displayMd" style={{ flexShrink: 1 }}>
        {title}
      </Heading>
      {trailing}
    </View>
  )
}
