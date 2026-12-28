import { Stack } from 'expo-router'

import { useTheme } from '../../lib/theme'

// Coach group (B-065 / ADR-0028). The root gate mounts it for a coach with aal2 only, so every
// query in here runs under aal2 and no screen checks MFA again.
export default function CoachLayout() {
  const theme = useTheme()
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}
    />
  )
}
