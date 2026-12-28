// The mark is copied into React, React Native and several static SVG files. This test keeps
// every copy on the same drawing and the generated images at the size their users expect.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { SARMAL_MARK_PATH } from '@/components/brand/SarmalMark'
import { tokens } from '@/design/tokens'

const ROOT = path.resolve(__dirname, '..', '..', '..', '..')
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8')

/** Width and height from the PNG IHDR chunk. */
function pngSize(file: string): [number, number] {
  const data = fs.readFileSync(path.join(ROOT, file))
  return [data.readUInt32BE(16), data.readUInt32BE(20)]
}

const BRAND_FILES = [
  'sarmal-logo.svg',
  'sarmal-logo-dark.svg',
  'sarmal-mark.svg',
  'sarmal-mark-dark.svg',
  'sarmal-mark-mono.svg',
]

const SOURCES = [
  'adaptive-foreground.svg',
  'adaptive-monochrome.svg',
  'app-icon.svg',
  'favicon.svg',
  'share-image.svg',
  'splash.svg',
  'splash-dark.svg',
]

describe('marka varlıkları', () => {
  it.each([
    'apps/mobile/components/ui/SarmalMark.tsx',
    'apps/web/src/app/icon.svg',
    ...BRAND_FILES.map((file) => `apps/web/public/brand/${file}`),
    ...SOURCES.map((file) => `scripts/brand/${file}`),
  ])('%s aynı sembol çizimini kullanır', (file) => {
    expect(read(file)).toContain(SARMAL_MARK_PATH)
  })

  it.each(BRAND_FILES)('%s web ve mobilde birebir aynı', (file) => {
    expect(read(`apps/mobile/assets/brand/${file}`)).toBe(read(`apps/web/public/brand/${file}`))
  })

  it.each([
    ['apps/web/src/app/opengraph-image.png', 1200, 630],
    ['apps/web/src/app/apple-icon.png', 180, 180],
    ['apps/web/public/icon-192.png', 192, 192],
    ['apps/web/public/icon-512.png', 512, 512],
    ['apps/mobile/assets/icons/icon.png', 1024, 1024],
    ['apps/mobile/assets/icons/adaptive-foreground.png', 1024, 1024],
    ['apps/mobile/assets/icons/adaptive-monochrome.png', 1024, 1024],
    ['apps/mobile/assets/icons/splash.png', 1024, 1024],
    ['apps/mobile/assets/icons/splash-dark.png', 1024, 1024],
  ])('%s boyutu %ix%i', (file, width, height) => {
    expect(pngSize(file)).toEqual([width, height])
  })

  it('app.json renkleri token değerleriyle aynı', () => {
    const { expo } = JSON.parse(read('apps/mobile/app.json')) as {
      expo: {
        backgroundColor: string
        primaryColor: string
        android: { adaptiveIcon: { backgroundColor: string } }
        plugins: (
          string | [string, { backgroundColor: string; dark: { backgroundColor: string } }]
        )[]
      }
    }
    const splash = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen')
    const options = Array.isArray(splash) ? splash[1] : undefined

    expect(expo.backgroundColor).toBe(tokens.light.bg)
    expect(expo.primaryColor).toBe(tokens.light.brandSurface)
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(tokens.light.brandSurface)
    expect(options?.backgroundColor).toBe(tokens.light.brandSurface)
    expect(options?.dark.backgroundColor).toBe(tokens.dark.bg)
  })
})
