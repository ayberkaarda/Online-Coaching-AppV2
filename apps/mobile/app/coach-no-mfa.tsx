import { View } from 'react-native'

import { SignOutButton } from '../components/SignOutButton'
import { Body, Heading, Screen } from '../components/ui'

// FAKTÖRSÜZ KOÇ (nadir) — ADR-0028: koç acil-erişim paneli aal2 step-up ile kapılıdır ve
// step-up mevcut bir TOTP faktörü gerektirir. Kayıt (QR okutma) mobilde SUNULMAZ (Karar 1) —
// hiç faktörü olmayan koç kurulumu web'de yapmalıdır. Bu ekran o durumu (RLS'in göstereceği
// boş/hatalı deneyim yerine) anlamlı, kısa bir yönlendirmeye çevirir.
export default function CoachNoMfaScreen() {
  return (
    <Screen center edgeTop>
      <View style={{ gap: 8 }}>
        <Heading variant="displayLg">Önce iki adımlı doğrulama</Heading>
        <Body color="textSecondary">
          Danışan bilgilerini açmak için hesabında iki adımlı doğrulama gerekir. Kurulum web
          uygulamasında. Kurduktan sonra buradan kodla girersin.
        </Body>
      </View>
      <SignOutButton />
    </Screen>
  )
}
