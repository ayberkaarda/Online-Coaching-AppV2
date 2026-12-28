// Renders every brand PNG (app icons, splash, share image, favicon) from its SVG source in
// `scripts/brand/`, plus the splash and share pictures of the README. Run it by hand after changing a source and commit the output:
//
//   node scripts/render-brand-assets.mjs
//
// Needs the workspace install and a Playwright Chromium. The browser stays headless.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCES = path.join(ROOT, 'scripts', 'brand')
const { chromium } = createRequire(path.join(ROOT, 'apps', 'web', 'package.json'))(
  '@playwright/test'
)

const MOBILE_ICONS = 'apps/mobile/assets/icons'

/** [source, output, width, height] */
const PNGS = [
  ['app-icon.svg', 'apps/web/public/icon-192.png', 192, 192],
  ['app-icon.svg', 'apps/web/public/icon-512.png', 512, 512],
  ['app-icon.svg', 'apps/web/src/app/apple-icon.png', 180, 180],
  ['app-icon.svg', `${MOBILE_ICONS}/icon.png`, 1024, 1024],
  ['adaptive-foreground.svg', `${MOBILE_ICONS}/adaptive-foreground.png`, 1024, 1024],
  ['adaptive-monochrome.svg', `${MOBILE_ICONS}/adaptive-monochrome.png`, 1024, 1024],
  ['favicon.svg', `${MOBILE_ICONS}/favicon.png`, 48, 48],
  ['splash.svg', `${MOBILE_ICONS}/splash.png`, 1024, 1024],
  ['splash-dark.svg', `${MOBILE_ICONS}/splash-dark.png`, 1024, 1024],
  ['share-image.svg', 'apps/web/src/app/opengraph-image.png', 1200, 630],
  ['share-image.svg', 'docs/images/design/share-image.png', 1200, 630],
]

/** Splash screens as a phone shows them: colours and mark width come from the mobile app config. */
const SPLASH_SCREEN = { width: 390, height: 844, scale: 2 }
const splashScreens = () => {
  const { expo } = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/mobile/app.json'), 'utf8'))
  const [, splash] = expo.plugins.find((plugin) => plugin[0] === 'expo-splash-screen')
  return [
    [
      'splash.svg',
      'docs/images/design/splash-light.png',
      splash.backgroundColor,
      splash.imageWidth,
    ],
    [
      'splash-dark.svg',
      'docs/images/design/splash-dark.png',
      splash.dark.backgroundColor,
      splash.imageWidth,
    ],
  ]
}
const ICO = { source: 'favicon.svg', output: 'apps/web/src/app/favicon.ico', sizes: [16, 32, 48] }

/** The share image has live text, so the page needs the real font files. */
const FONT_DIR = 'apps/mobile/node_modules/@expo-google-fonts/atkinson-hyperlegible-next'
const FONT_FACES = [
  [400, '400Regular/AtkinsonHyperlegibleNext_400Regular.ttf'],
  [800, '800ExtraBold/AtkinsonHyperlegibleNext_800ExtraBold.ttf'],
]
  .map(([weight, file]) => {
    const data = fs.readFileSync(path.join(ROOT, FONT_DIR, file)).toString('base64')
    return `@font-face{font-family:"Atkinson Hyperlegible Next";font-weight:${weight};src:url(data:font/ttf;base64,${data})}`
  })
  .join('')

/** Packs PNG buffers into a single .ico container. */
export function packIco(images) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map((image) => image.data)])
}

async function main() {
  fs.mkdirSync(path.join(ROOT, 'docs/images/design'), { recursive: true })
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()

  const render = async (source, width, height) => {
    const svg = fs.readFileSync(path.join(SOURCES, source), 'utf8')
    await page.setViewportSize({ width, height })
    await page.setContent(
      `<style>${FONT_FACES}body{margin:0}svg{display:block;width:${width}px;height:${height}px}</style>${svg}`
    )
    await page.evaluate(() => document.fonts.ready)
    return page.screenshot({ omitBackground: true })
  }

  try {
    for (const [source, output, width, height] of PNGS) {
      fs.writeFileSync(path.join(ROOT, output), await render(source, width, height))
      console.log(`${source} -> ${output} (${width}x${height})`)
    }
    const phone = await browser.newPage({
      viewport: { width: SPLASH_SCREEN.width, height: SPLASH_SCREEN.height },
      deviceScaleFactor: SPLASH_SCREEN.scale,
    })
    for (const [source, output, background, markWidth] of splashScreens()) {
      const svg = fs.readFileSync(path.join(SOURCES, source), 'utf8')
      await phone.setContent(
        `<style>body{margin:0;height:100vh;display:grid;place-items:center;background:${background}}svg{width:${markWidth}px;height:${markWidth}px}</style>${svg}`
      )
      fs.writeFileSync(path.join(ROOT, output), await phone.screenshot())
      console.log(`${source} -> ${output}`)
    }
    const images = []
    for (const size of ICO.sizes) {
      images.push({ size, data: await render(ICO.source, size, size) })
    }
    fs.writeFileSync(path.join(ROOT, ICO.output), packIco(images))
    console.log(`${ICO.source} -> ${ICO.output} (${ICO.sizes.join(', ')})`)
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
