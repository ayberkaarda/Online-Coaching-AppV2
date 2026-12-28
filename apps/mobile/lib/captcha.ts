// The sign-in captcha on the phone. The auth server decides whether one is needed: the app signs
// in without a token first and opens the captcha page of the web app only when it is told to.
// So the captcha can be turned on later without a new build. No React Native imports here, the
// tests run this file in plain node.

const CAPTCHA_SERVICE = 'https://challenges.cloudflare.com'

function originOf(url: string): string | null {
  return /^https?:\/\/[^/?#]+/i.exec(url)?.[0]?.toLowerCase() ?? null
}

export function captchaPageUrl(webUrl: string): string {
  return `${webUrl}/captcha`
}

/** The page may load itself and the captcha service, nothing else. */
export function mayOpenInCaptcha(url: string, webUrl: string): boolean {
  // The widget builds its frames from empty documents.
  if (url === 'about:blank' || url === 'about:srcdoc') return true
  const origin = originOf(url)
  return origin !== null && (origin === originOf(webUrl) || origin === CAPTCHA_SERVICE)
}

/** The token in a message of the captcha page, or `null` for any other message. */
export function readCaptchaToken(
  message: { url: string; data: string },
  webUrl: string
): string | null {
  const origin = originOf(message.url)
  if (origin === null || origin !== originOf(webUrl)) return null
  try {
    const parsed: unknown = JSON.parse(message.data)
    if (typeof parsed !== 'object' || parsed === null) return null
    const { type, token } = parsed as { type?: unknown; token?: unknown }
    return type === 'captcha' && typeof token === 'string' && token !== '' ? token : null
  } catch {
    return null
  }
}
