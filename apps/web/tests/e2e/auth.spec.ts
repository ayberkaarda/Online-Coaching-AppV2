// Kimlik doğrulama akışları: yönlendirme, hatalı giriş, başarılı giriş, çıkış, form doğrulama.
// NOT: test.describe.serial KULLANILMAZ — testler paralel çalışabilir, her biri kendi
// giriş adımını kurar.

import { TEST_USERS, clientNavigation, login, logout } from './fixtures'
// SALT OKUNUR testler: paylaşılan kaynak ilan etmezler, kilit fixture'ı no-op'tur
// ve tam paralel koşarlar (bkz. tests/e2e/resource-lock.ts).
import { expect, test } from './resource-lock'

test.describe('Kimlik Doğrulama', () => {
  test("giriş yapmadan / adresine gidince /login'e yönlendirilir", async ({ page }) => {
    await page.goto('/')
    await page.waitForURL('/login')
    await expect(page.getByLabel('E-posta')).toBeVisible()
  })

  test("yanlış şifreyle giriş denemesi hata mesajı gösterir ve /login'de kalınır", async ({
    page,
  }) => {
    await page.goto('/login')
    await page.getByLabel('E-posta').fill(TEST_USERS.client.email)
    await page.getByLabel('Şifre', { exact: true }).fill('YanlisSifre123!')
    await page.getByRole('button', { name: 'Giriş yap', exact: true }).click()

    await expect(
      page.getByRole('alert').filter({ hasText: 'E-posta veya şifre hatalı!' })
    ).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test('doğru bilgilerle giriş yapınca danışanın bölümleri ve bugünün işleri görünür', async ({
    page,
  }) => {
    await login(page, TEST_USERS.client)

    await expect(clientNavigation(page)).toBeVisible()
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
  })

  test("çıkış yapınca /login'e döner ve korumalı sayfaya erişilemez", async ({ page }) => {
    await login(page, TEST_USERS.client)
    await logout(page)

    await expect(page).toHaveURL(/\/login/)

    // Asıl güvenlik iddiası: çıkış sonrası korumalı sayfaya doğrudan gidilemez.
    // Bu, geri tuşuna göre dayanıklıdır — tarayıcı geçmişinin derinliğine bağımlı değildir.
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)

    // Ek kontrol: geri tuşu da dashboard'a geri dönmemeli. Bazı ortamlarda sığ
    // tarayıcı geçmişi yüzünden goBack() `about:blank`'e düşebilir; bu durumda
    // navigasyon gerçekleşmediğinden (response null) iddiayı atlıyoruz, çünkü
    // about:blank zaten korumalı içerik göstermiyor.
    const response = await page.goBack()
    if (response) {
      await expect(page).toHaveURL(/\/login/)
    } else {
      await expect(clientNavigation(page)).not.toBeVisible()
    }
  })

  test('boş formu göndermeye çalışınca alan doğrulama hataları görünür', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Giriş yap', exact: true }).click()

    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })
})
