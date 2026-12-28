// Takes the README pictures of the web and the mobile app. A tool to run by hand after the
// interface changed; it is not a test and CI does not run it.
//
//   node scripts/capture-screenshots.mjs
//   node scripts/capture-screenshots.mjs --only=client-today
//   node scripts/capture-screenshots.mjs --list
//
// Before the run:
//   1. The local Supabase stack is up and seeded. It is only used to sign in.
//   2. The web app answers on SHOT_BASE_URL (default http://localhost:3000):
//      `pnpm run build && pnpm run start`.
//   3. The coach has a TOTP factor. `pnpm run test:e2e` creates one and writes
//      `apps/web/.e2e-coach-totp.json`; E2E_COACH_TOTP_SECRET works too.
//   4. For the mobile pictures a web export built against the local stack:
//      `pnpm --filter mobile export --platform web --output-dir dist`
//      Another folder can be given in SHOT_MOBILE_DIR. Without an export they are skipped.
//
// What is on the pictures comes from `scripts/capture/demo-data.mjs`: invented people, answered
// inside the browser. No row is read from or written to the database. The browser is headless.
//
// Signing in as the coach confirms a TOTP code, and that ends the coach's other sessions.

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { buildDemoData, CLIENT_ID } from './capture/demo-data.mjs'
import { mockApi } from './capture/mock-api.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WEB_ROOT = path.join(ROOT, 'apps', 'web')
const OUT_DIR = path.join(ROOT, 'docs', 'images', 'app')
const MOBILE_DIR = path.resolve(
  process.env.SHOT_MOBILE_DIR ?? path.join(ROOT, 'apps', 'mobile', 'dist')
)
const BASE_URL = process.env.SHOT_BASE_URL ?? 'http://localhost:3000'
const PASSWORD = process.env.SHOT_PASSWORD ?? process.env.E2E_PASSWORD ?? 'Passw0rd!23'
const ACCOUNTS = { client: 'client1@example.com', coach: 'coach@example.com' }

// Playwright and otplib belong to `apps/web`; pnpm does not expose them at the root.
const webRequire = createRequire(path.join(WEB_ROOT, 'package.json'))
const { chromium } = webRequire('@playwright/test')
const { generate: generateTotp } = webRequire('otplib')

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
}

const button = (page, name) => page.getByRole('button', { name })
const openClient = `/clients?client=${CLIENT_ID}`

/**
 * One picture per entry, or two when `themes` lists both. The number keeps the README order.
 * `app` is web or mobile; `open` is the first address; `steps` runs before the picture.
 */
const PICTURES = [
  {
    name: 'coach-queue',
    app: 'web',
    who: 'coach',
    open: '/',
    themes: ['light', 'dark'],
    // The form of the client with the longest history shows the most of the screen.
    steps: async (page) => {
      await button(page, /Elif Şahin.*Form check/).click()
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(800)
    },
  },
  { name: 'coach-client', app: 'web', who: 'coach', open: openClient },
  {
    name: 'coach-training',
    app: 'web',
    who: 'coach',
    open: `${openClient}&tab=workout`,
  },
  { name: 'client-today', app: 'web', who: 'client', open: '/', themes: ['light', 'dark'] },
  { name: 'client-training', app: 'web', who: 'client', open: '/?tab=workout' },
  { name: 'client-progress', app: 'web', who: 'client', open: '/?tab=stats' },
  { name: 'client-nutrition', app: 'web', who: 'client', open: '/?tab=nutrition' },
  {
    name: 'client-today-phone',
    app: 'web',
    who: 'client',
    open: '/',
    device: PHONE,
    themes: ['light', 'dark'],
  },
  { name: 'mobile-today', app: 'mobile', who: 'client', open: '/', themes: ['light', 'dark'] },
  {
    name: 'mobile-set',
    app: 'mobile',
    who: 'client',
    open: '/',
    themes: ['light', 'dark'],
    steps: async (page) => {
      await button(page, 'Antrenmana başla').click()
      await page.waitForTimeout(900)
      for (let set = 0; set < 2; set += 1) {
        await button(page, /seti kaydet|setini kaydet/).click()
        await page.waitForTimeout(900)
      }
    },
  },
  { name: 'mobile-chat', app: 'mobile', who: 'client', open: '/', route: '/chat' },
  { name: 'mobile-coach-queue', app: 'mobile', who: 'coach', open: '/', themes: ['light', 'dark'] },
]

const fileNames = (picture, index) =>
  (picture.themes ?? ['light']).map((theme) => ({
    theme,
    file: `${String(index + 1).padStart(2, '0')}-${picture.name}${theme === 'dark' ? '-dark' : ''}.png`,
  }))

function parseArgs(argv) {
  let only = null
  for (const arg of argv) {
    const match = /^--only=(.+)$/.exec(arg)
    if (match) only = match[1]
    else if (arg === '--list' || arg === '--help') {
      PICTURES.forEach((picture, i) => {
        for (const { file } of fileNames(picture, i)) console.log(file)
      })
      process.exit(0)
    } else throw new Error(`Unknown argument: ${arg} (use --list or --only=<name>)`)
  }
  if (only !== null && !PICTURES.some((picture) => picture.name === only)) {
    throw new Error(
      `Unknown picture: ${only}. Known: ${PICTURES.map((picture) => picture.name).join(', ')}`
    )
  }
  return only
}

function coachSecret() {
  if (process.env.E2E_COACH_TOTP_SECRET) return process.env.E2E_COACH_TOTP_SECRET
  const file = path.join(WEB_ROOT, '.e2e-coach-totp.json')
  if (!fs.existsSync(file)) {
    throw new Error('The coach has no stored TOTP secret. Run `pnpm run test:e2e` once.')
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')).secret
}

/** Signs in through the real form and returns the browser state for every later page. */
async function signIn(browser, who) {
  const context = await browser.newContext({ baseURL: BASE_URL })
  const page = await context.newPage()
  await page.goto('/login')
  await page.getByLabel('E-posta').fill(ACCOUNTS[who])
  await page.getByLabel('Şifre', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Giriş yap', exact: true }).click()
  await page.waitForURL((url) => url.pathname !== '/login')

  if (who === 'coach') {
    const secret = coachSecret()
    await page.goto('/profile#guvenlik')
    const code = page.locator('#mfa-stepup-code')
    for (let attempt = 1; ; attempt += 1) {
      await code.fill(await generateTotp({ secret }))
      await page.getByRole('button', { name: 'Doğrula', exact: true }).click()
      try {
        await code.waitFor({ state: 'hidden', timeout: 15_000 })
        break
      } catch (error) {
        // The code may have been made at the edge of its 30 second window.
        if (attempt === 2) throw error
        await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 250)
      }
    }
  }
  const state = await context.storageState()
  await context.close()
  return state
}

/** The mobile export keeps the same session in local storage instead of cookies. */
function sessionFromCookies(state) {
  const parts = state.cookies
    .filter((cookie) => /^sb-.+-auth-token(\.\d+)?$/.test(cookie.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
  if (parts.length === 0) throw new Error('No session cookie after signing in.')
  const value = decodeURIComponent(parts.map((cookie) => cookie.value).join(''))
  return {
    key: parts[0].name.replace(/\.\d+$/, ''),
    value: value.startsWith('base64-')
      ? Buffer.from(value.slice(7), 'base64url').toString('utf8')
      : value,
  }
}

/** Serves the mobile web export from this process on a free port. */
async function serveMobile() {
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.ttf': 'font/ttf',
    '.ico': 'image/x-icon',
  }
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    let file = path.join(MOBILE_DIR, decodeURIComponent(pathname))
    const inside = file.startsWith(MOBILE_DIR)
    if (!inside || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(MOBILE_DIR, 'index.html')
    }
    response.writeHead(200, {
      'content-type': types[path.extname(file)] ?? 'application/octet-stream',
    })
    fs.createReadStream(file).pipe(response)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, url: `http://localhost:${server.address().port}` }
}

async function takePicture(browser, { picture, theme, file, state, mobileUrl }) {
  const mobile = picture.app === 'mobile'
  const context = await browser.newContext({
    ...(picture.device ?? (mobile ? PHONE : DESKTOP)),
    baseURL: mobile ? mobileUrl : BASE_URL,
    storageState: mobile ? undefined : state,
    colorScheme: theme,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    reducedMotion: 'reduce',
  })
  if (mobile) {
    const session = sessionFromCookies(state)
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), session)
  }
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  try {
    await mockApi(page, buildDemoData(), picture.who)
    await page.goto(picture.open)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(mobile ? 2500 : 1000)
    if (picture.route) {
      // A reload would lose nothing here, but the export has a single page to load.
      await page.evaluate((route) => {
        history.pushState(null, '', route)
        dispatchEvent(new PopStateEvent('popstate'))
      }, picture.route)
      await page.waitForTimeout(1000)
    }
    if (picture.steps) await picture.steps(page)
    await page.mouse.move(0, 0)
    const target = path.join(OUT_DIR, file)
    await page.screenshot({ path: target, animations: 'disabled', caret: 'hide' })
    console.log(`${file}  ${(fs.statSync(target).size / 1024).toFixed(0)} KB`)
  } finally {
    await context.close()
  }
}

async function main() {
  const only = parseArgs(process.argv.slice(2))
  const hasMobile = fs.existsSync(path.join(MOBILE_DIR, 'index.html'))
  const jobs = PICTURES.flatMap((picture, i) =>
    fileNames(picture, i).map((names) => ({ picture, ...names }))
  ).filter(({ picture }) => only === null || picture.name === only)

  const response = await fetch(`${BASE_URL}/login`, { redirect: 'manual' }).catch(() => null)
  if (!response?.ok) throw new Error(`The web app does not answer on ${BASE_URL}.`)
  if (!hasMobile) console.log(`No mobile export in ${MOBILE_DIR}, its pictures are skipped.`)

  fs.mkdirSync(OUT_DIR, { recursive: true })
  // Date fields follow the browser's own language, not the page's.
  const browser = await chromium.launch({ headless: true, args: ['--lang=tr-TR'] })
  const mobile = hasMobile ? await serveMobile() : null
  try {
    const states = {}
    for (const job of jobs) {
      if (job.picture.app === 'mobile' && !mobile) continue
      const { who } = job.picture
      states[who] ??= await signIn(browser, who)
      await takePicture(browser, { ...job, state: states[who], mobileUrl: mobile?.url })
    }
  } finally {
    mobile?.server.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
