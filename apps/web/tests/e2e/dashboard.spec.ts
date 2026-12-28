// Bölümler, klavye navigasyonu, tema değiştirme ve rol bazlı erişim testleri.

import {
  TEST_USERS,
  clientNavigation,
  coachNavigation,
  login,
  loginAsCoach,
  openSection,
} from './fixtures'
// Bu dosyadaki testler SALT OKUNUR (bölüm gezinme, tema, rol bazlı yönlendirme):
// hiçbir paylaşılan kaynağa yazmadıkları için `resource(...)` ilan ETMEZLER ve
// kilit fixture'ı onlar için no-op'tur — tam paralel koşmaya devam ederler.
// `test` yine de ortak sarmalayıcıdan alınır ki ileride yazan bir senaryo
// eklenirse kilit mekanizması hazır olsun (bkz. tests/e2e/resource-lock.ts).
import { expect, test } from './resource-lock'

// The address of every section and its title. The chat names its partner instead.
const SECTIONS = [
  { tab: 'workout', title: 'Antrenman' },
  { tab: 'nutrition', title: 'Beslenme' },
  { tab: 'stats', title: 'İlerleme' },
  { tab: 'daily', title: 'Günlük rapor' },
  { tab: 'announcements', title: 'Bildirimler' },
] as const

test.describe('Danışan bölümleri', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.client)
  })

  test('her bölümün adresi vardır ve sayfa yenilenince aynı bölüm açılır', async ({ page }) => {
    const main = page.getByRole('main')
    for (const { tab, title } of SECTIONS) {
      await openSection(page, tab)
      await expect(main.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
    }
    await openSection(page, 'workout', 'log')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Kayıtlar', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  test('menü bölümü değiştirir, geri tuşu öncekine döner', async ({ page }) => {
    const main = page.getByRole('main')
    const today = await main.getByRole('heading', { level: 1 }).textContent()

    await clientNavigation(page)
      .getByRole('link', { name: /Beslenme/ })
      .click()
    await expect(main.getByRole('heading', { level: 1, name: 'Beslenme' })).toBeVisible()
    await expect(page).toHaveURL(/tab=nutrition/)
    await expect(clientNavigation(page).getByRole('link', { name: /Beslenme/ })).toHaveAttribute(
      'aria-current',
      'page'
    )

    await page.goBack()
    await expect(main.getByRole('heading', { level: 1, name: today ?? '' })).toBeVisible()
  })

  test('bölümler klavyeyle gezilir', async ({ page }) => {
    const nav = clientNavigation(page)
    await nav.getByRole('link', { name: /Bugün/ }).focus()
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('link', { name: /Antrenman/ })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1, name: 'Antrenman' })
    ).toBeVisible()
  })

  test("tema değiştirme butonu html elemanının class'ını dark <-> açık arasında değiştirir", async ({
    page,
  }) => {
    const html = page.locator('html')
    const isDark = async (): Promise<boolean> =>
      ((await html.getAttribute('class')) ?? '').includes('dark')

    // On a phone the switch is on the account page, on a desktop always in the rail.
    await page.goto('/profile')
    const toggle = page.getByRole('button', { name: /temaya geç/i })
    const before = await isDark()

    await toggle.click()
    await expect.poll(isDark).toBe(!before)

    await toggle.click()
    await expect.poll(isDark).toBe(before)
  })

  test("danışan /users adresine giderse /'e geri yönlendirilir", async ({ page }) => {
    await page.goto('/users')
    await page.waitForURL('/')
  })
})

test.describe('Koç Paneli', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsCoach(page)
  })

  test('koç bölümleri ve "Kullanıcı yönetimi" bağlantısı görünür', async ({ page }) => {
    await expect(coachNavigation(page)).toBeVisible()
    await expect(coachNavigation(page).getByRole('link', { name: /Kullanıcı/ })).toBeVisible()
  })

  test('danışan seçilmeden danışan sayfasında içerik yerine seçim istenir', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/clients')
    await expect(page.getByLabel('Danışan ara')).toBeVisible()
    await expect(page.getByRole('tabpanel')).toHaveCount(0)
    // Telefonda listenin kendisi ekranın tamamıdır; ayrıca bir uyarı gösterilmez.
    if (!isMobile) await expect(page.getByText('Soldaki listeden bir danışan seç.')).toBeVisible()
  })

  test('koç /users sayfasına gidebilir', async ({ page }) => {
    await coachNavigation(page)
      .getByRole('link', { name: /Kullanıcı/ })
      .click()
    await page.waitForURL('/users')
    await expect(page.getByRole('heading', { level: 1, name: 'Kullanıcı yönetimi' })).toBeVisible()
  })
})
