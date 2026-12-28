// Shows the captcha page of the web app over the sign-in screen and hands back its token.

import { useState } from 'react'
import { View } from 'react-native'
import { WebView } from 'react-native-webview'

import { captchaPageUrl, mayOpenInCaptcha, readCaptchaToken } from '../lib/captcha'
import { Body, Sheet } from './ui'

interface CaptchaSheetProps {
  visible: boolean
  /** Address of the web app. */
  webUrl: string
  onToken: (token: string) => void
  onClose: () => void
}

export function CaptchaSheet({ visible, webUrl, onToken, onClose }: CaptchaSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Güvenlik doğrulaması">
      {/* Mounted per opening: a token is valid once, so every opening needs a fresh page. */}
      {visible ? (
        <CaptchaPage webUrl={webUrl} onToken={onToken} />
      ) : (
        <View style={{ height: 200 }} />
      )}
    </Sheet>
  )
}

function CaptchaPage({ webUrl, onToken }: Pick<CaptchaSheetProps, 'webUrl' | 'onToken'>) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return <Body>Doğrulama açılamadı. Bağlantını kontrol et, sonra yeniden dene.</Body>
  }

  return (
    <View style={{ height: 200 }}>
      <WebView
        source={{ uri: captchaPageUrl(webUrl) }}
        // Every address goes through the check below. A narrower list here would open the
        // others in the browser instead of blocking them.
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={({ url }) => mayOpenInCaptcha(url, webUrl)}
        onMessage={({ nativeEvent }) => {
          const token = readCaptchaToken(nativeEvent, webUrl)
          if (token) onToken(token)
        }}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        style={{ backgroundColor: 'transparent' }}
      />
    </View>
  )
}
