import { useApiBaseUrl, useSupabaseClient } from '@repo/api-client/context'
import { isCaptchaError } from '@repo/api-client/error-text'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'

import { CaptchaSheet } from '../components/CaptchaSheet'
import { Body, Button, Heading, Input, SarmalMark, Screen } from '../components/ui'

// Sign-in screen (B-052, identity: ADR-0033).
//
// NEDEN `useSignIn` (paket hook'u) DEĞİL, doğrudan `supabase.auth.signInWithPassword`:
// `useSignIn` girişi kendi SUNUCUMUZUN `/api/auth/sign-in` ucuna taşır (uygulama katmanı
// kaba kuvvet sınırı için — useSession.ts). O uç `apps/web`'e aittir; mobil HOSTED GoTrue'ya
// DOĞRUDAN gider (kendi hız sınırı orada). Yine de istemci enjekte edilmiş paket üzerinden
// (`useSupabaseClient()`) alınır — ADR-0024 enjeksiyon deseninin tüketimi budur.
//
// Oturum başarıda SecureStore'a yazılır (fabrika `persistSession: true`); `useSession`'ın
// `onAuthStateChange` dinleyicisi oturum önbelleğini doldurur ve `app/_layout.tsx` kapısı
// otomatik olarak doğru ekrana geçer — burada elle yönlendirme YOKTUR. Sunum değişti,
// veri/oturum mantığı AYNI kaldı.
export default function SignInScreen() {
  const supabase = useSupabaseClient()
  const webUrl = useApiBaseUrl()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [captchaOpen, setCaptchaOpen] = useState(false)

  async function handleSignIn(captchaToken?: string) {
    setError(null)
    setSubmitting(true)
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        ...(captchaToken ? { options: { captchaToken } } : {}),
      })
      // The auth server checks the captcha before the password. The first refusal opens it; one
      // that comes after a token must not, or the sheet would open again and again.
      if (isCaptchaError(signInError)) {
        if (webUrl && !captchaToken) setCaptchaOpen(true)
        else setError('Güvenlik doğrulaması tamamlanamadı. Biraz sonra yeniden dene.')
        return
      }
      if (signInError) {
        // GoTrue "Invalid login credentials" döner; kullanıcıya nötr Türkçe mesaj.
        setError('E-posta veya şifre hatalı.')
        return
      }
      // Rol/MFA sorguları oturumsuzken hata almış olabilir; kapının doğru kararı verebilmesi
      // için tazelenir (oturum sorgusu `onAuthStateChange` ile zaten dolar).
      await queryClient.invalidateQueries()
    } catch {
      setError('Giriş yapılamadı. Bağlantını kontrol et, sonra yeniden dene.')
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmit = email.trim().length > 0 && password.length > 0

  return (
    <Screen center edgeTop contentStyle={{ gap: 28 }}>
      {/* Mark and logotype, same proportions as the web logo. */}
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel="Sarmal"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <SarmalMark size={40} />
        <Heading variant="displayXl" color="accent">
          sarmal
        </Heading>
      </View>

      <View style={{ gap: 16 }}>
        <Body color="textSecondary">Koçunun davet ettiği e-posta ile giriş yap.</Body>
        <Input
          label="E-posta"
          placeholder="ornek@eposta.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
          value={email}
          onChangeText={setEmail}
          editable={!submitting}
        />
        <Input
          label="Şifre"
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => {
            if (canSubmit && !submitting) void handleSignIn()
          }}
          editable={!submitting}
          error={error}
        />
        <Button
          title="Giriş yap"
          size="lg"
          onPress={() => void handleSignIn()}
          pending={submitting}
          disabled={!canSubmit}
        />
      </View>

      {webUrl ? (
        <CaptchaSheet
          visible={captchaOpen}
          webUrl={webUrl}
          onToken={(token) => {
            setCaptchaOpen(false)
            void handleSignIn(token)
          }}
          onClose={() => setCaptchaOpen(false)}
        />
      ) : null}
    </Screen>
  )
}
