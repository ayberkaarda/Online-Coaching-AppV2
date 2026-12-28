import { isValidTotpCode, normalizeTotpCode, useMfaStatus, useVerifyTotp } from '@repo/api-client'
import { useState } from 'react'
import { View } from 'react-native'

import { SignOutButton } from '../components/SignOutButton'
import { Body, Button, Heading, Input, LoadingState, Screen } from '../components/ui'

// STEP-UP EKRANI (B-065 / ADR-0028) — aal1→aal2 SEVİYE YÜKSELTME.
//
// Bu ekran mevcut, DOĞRULANMIŞ bir TOTP faktörünü `challenge()` + `verify()` ile onaylatır.
// KAYIT (enroll / QR okutma) YOKTUR (ADR-0028 Karar 1): mobilde ilk kez MFA'ya kaydolan koç
// senaryosu kapsam dışıdır; QR'ı aynı telefonda hem üretip hem okutmak anlamsızdır.
//
// EKRAN ROLÜ BİLMEZ: kök kapı (`_layout.tsx`) hem koçu hem opt-in MFA danışanını `needsStepUp`
// dalıyla buraya yollar. `useVerifyTotp` başarıda TÜM query'leri invalidate eder → kapı yeniden
// değerlenir ve koç→panel, danışan→tabs olarak DOĞRU dağıtır (bkz. hook başlığı).
//
// GERÇEK SINIR VERİTABANINDADIR: `mfa_aal2_gate` RESTRICTIVE RLS (14 tablo) aal1'de koça hiçbir
// satır göstermez; bu ekran o "0 satır / permission denied" deneyimini anlamlı bir adıma çevirir.
export default function StepUpScreen() {
  const { data: status, isLoading } = useMfaStatus()
  const verifyTotp = useVerifyTotp()
  const [code, setCode] = useState('')

  const factor = status?.verifiedTotpFactor ?? null

  if (isLoading) {
    return (
      <Screen scroll={false} center edgeTop>
        <LoadingState label="Doğrulama hazırlanıyor" />
      </Screen>
    )
  }

  // The gate does not send anyone without a factor here; if it ever happens, there is a way out.
  if (!factor) {
    return (
      <Screen center edgeTop>
        <View style={{ gap: 8 }}>
          <Heading variant="displayLg">Doğrulama kurulu değil</Heading>
          <Body color="textSecondary">
            İki adımlı doğrulamayı web uygulamasından kur, sonra yeniden giriş yap.
          </Body>
        </View>
        <SignOutButton />
      </Screen>
    )
  }

  function handleVerify() {
    if (!factor) return
    verifyTotp.mutate({ factorId: factor.id, code }, { onSuccess: () => setCode('') })
  }

  return (
    <Screen center edgeTop>
      <View style={{ gap: 8 }}>
        <Heading variant="displayLg">Doğrulama kodu</Heading>
        <Body color="textSecondary">Doğrulama uygulamandaki 6 haneli kodu yaz.</Body>
      </View>

      <View style={{ gap: 16 }}>
        <Input
          label="Kod"
          mono
          value={code}
          onChangeText={(text) => setCode(normalizeTotpCode(text))}
          placeholder="123456"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          onSubmitEditing={() => {
            if (isValidTotpCode(code)) handleVerify()
          }}
          editable={!verifyTotp.isPending}
          accessibilityLabel="Doğrulama kodu"
        />
        {/* B-061: verifying ends the other sessions; people should know before they do it. */}
        <Body variant="bodySm" color="textSecondary">
          Doğrulayınca diğer cihazlardaki oturumların kapanır.
        </Body>
        <Button
          title="Doğrula"
          size="lg"
          onPress={handleVerify}
          pending={verifyTotp.isPending}
          disabled={!isValidTotpCode(code)}
        />
        <SignOutButton />
      </View>
    </Screen>
  )
}
