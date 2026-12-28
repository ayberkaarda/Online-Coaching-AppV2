import { useCoachId } from '@repo/api-client'
import { KeyboardAvoidingView, Platform, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { MessageThread } from '../../components/chat/MessageThread'
import { PushPrompt } from '../../components/PushSetting'
import { EmptyState, ErrorState, GUTTER, LoadingState, ScreenTitle } from '../../components/ui'
import { useTheme } from '../../lib/theme'
import { useCurrentUserId } from '../../lib/useCurrentUserId'

// Chat with the coach. Sending photos is not offered here; photos sent from the web show up.
export default function ChatScreen() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const userId = useCurrentUserId()
  const coach = useCoachId()

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={{
          paddingTop: insets.top + theme.spacing.lg,
          paddingHorizontal: GUTTER,
          paddingBottom: 12,
        }}
      >
        <ScreenTitle title="Sohbet" />
      </View>
      {coach.isLoading ? (
        <LoadingState label="Sohbet yükleniyor" />
      ) : coach.isError ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <ErrorState message="Sohbet açılamadı" onRetry={() => void coach.refetch()} />
        </View>
      ) : !coach.data || !userId ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <EmptyState title="Koçun yok" description="Bir koça bağlanınca buradan yazışırsınız." />
        </View>
      ) : (
        <MessageThread
          userId={userId}
          partnerId={coach.data}
          clientId={userId}
          empty="Henüz mesaj yok. İlk mesajı sen yaz."
          placeholder="Koçuna yaz"
          footer={<PushPrompt text="Koçun yazınca haber verelim mi?" />}
        />
      )}
    </KeyboardAvoidingView>
  )
}
