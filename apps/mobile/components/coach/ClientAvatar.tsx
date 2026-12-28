import { useState } from 'react'
import { Image, View } from 'react-native'

import { useTheme } from '../../lib/theme'
import { Body } from '../ui'

const SIZE = 44

/** First and last word; whole characters, so "İ" and accents stay intact. */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = Array.from(words[0] ?? '')[0] ?? '?'
  const last = words.length > 1 ? (Array.from(words.at(-1) ?? '')[0] ?? '') : ''
  return (first + last).toLocaleUpperCase('tr-TR')
}

/** Decorative: the name is always next to it. */
export function ClientAvatar({ name, url }: { name: string; url: string | null }) {
  const theme = useTheme()
  const [failed, setFailed] = useState(false)
  const box = { width: SIZE, height: SIZE, borderRadius: theme.radius.control, flexShrink: 0 }
  if (url && !failed) {
    return <Image source={{ uri: url }} onError={() => setFailed(true)} style={box} />
  }
  return (
    <View
      style={{
        ...box,
        backgroundColor: theme.colors.surfaceSunken,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Body variant="bodySmStrong" color="textSecondary" maxFontSizeMultiplier={1.2}>
        {initials(name)}
      </Body>
    </View>
  )
}
