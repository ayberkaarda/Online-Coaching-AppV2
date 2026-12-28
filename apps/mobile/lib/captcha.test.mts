import assert from 'node:assert/strict'
import { test } from 'node:test'

const { captchaPageUrl, mayOpenInCaptcha, readCaptchaToken } = await import('./captcha.ts')

const WEB = 'https://app.example.com'
const PAGE = captchaPageUrl(WEB)
const solved = JSON.stringify({ type: 'captcha', token: 'abc' })

test('reads the token the captcha page sends', () => {
  assert.equal(readCaptchaToken({ url: PAGE, data: solved }, WEB), 'abc')
})

test('ignores messages from other addresses', () => {
  for (const url of [
    'https://evil.example.com/captcha',
    'https://app.example.com.evil.com/captcha',
    'http://app.example.com/captcha',
    'https://challenges.cloudflare.com/',
    'about:blank',
    '',
  ]) {
    assert.equal(readCaptchaToken({ url, data: solved }, WEB), null, url)
  }
})

test('ignores messages that carry no token', () => {
  for (const data of [
    '',
    'null',
    '5',
    '{',
    '{"type":"captcha"}',
    '{"type":"captcha","token":""}',
  ]) {
    assert.equal(readCaptchaToken({ url: PAGE, data }, WEB), null, data)
  }
  assert.equal(readCaptchaToken({ url: PAGE, data: '{"type":"other","token":"abc"}' }, WEB), null)
})

test('opens only the web app and the captcha service', () => {
  for (const url of [
    PAGE,
    'https://challenges.cloudflare.com/cdn-cgi/challenge-platform/x',
    'about:blank',
    'about:srcdoc',
  ]) {
    assert.equal(mayOpenInCaptcha(url, WEB), true, url)
  }
  for (const url of [
    'https://www.cloudflare.com/privacypolicy/',
    'https://challenges.cloudflare.com.evil.com/',
    'https://app.example.com@evil.com/',
    'intent://scan/#Intent;scheme=zxing;end',
    'javascript:alert(1)',
  ]) {
    assert.equal(mayOpenInCaptcha(url, WEB), false, url)
  }
})
