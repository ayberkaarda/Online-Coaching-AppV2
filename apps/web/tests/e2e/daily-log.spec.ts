// Ana akış: giriş -> günlük veri ekleme -> kaydın rapor listesinde görünmesi.
// Benzersiz değerler kullanılır ki assertion'lar önceki koşulardan kalan kayıtlarla çakışmasın.

import { TEST_USERS, login, openSection } from './fixtures'
import { expect, resource, test } from './resource-lock'

test.describe('Günlük Veriler', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USERS.client)
    await openSection(page, 'daily')
  })

  test(
    'geçerli bir günlük veri girişi kaydedilir ve rapor listesinde görünür',
    // İZOLASYON: kayıt (client1, BUGÜN) anahtarıyla UPSERT edilir — yani aynı
    // satır. chromium + Mobile Chrome projeleri bu testi AYNI anda koşturduğunda
    // iki kopya aynı satırı farklı makrolarla eziyor ve "en üstteki kart" iddiası
    // diğerinin değerlerini görebiliyordu. Kaynak kilidi ikisini sıraya sokar.
    { annotation: resource('daily-logs:client1') },
    async ({ page }) => {
      const protein = Math.floor(Math.random() * 100) + 100 // 100-199
      const carb = Math.floor(Math.random() * 100) + 200 // 200-299
      const fat = Math.floor(Math.random() * 50) + 30 // 30-79
      const water = (Math.random() * 8 + 1).toFixed(1) // 1.0-9.0
      const sodium = Math.floor(Math.random() * 3000) + 500 // 500-3499

      await page.getByLabel('Su (litre)').fill(water)
      await page.getByLabel('Sodyum (mg)').fill(String(sodium))
      await page.getByLabel('Protein (g)').fill(String(protein))
      await page.getByLabel('Karbonhidrat (g)').fill(String(carb))
      await page.getByLabel('Yağ (g)').fill(String(fat))

      await page.getByRole('button', { name: /Raporu (gönder|güncelle)/ }).click()

      await expect(page.getByText('Günlük veriler kaydedildi.')).toBeVisible()

      // Kayıt UPSERT edildiği için az önce gönderilen rapor her zaman listenin en üstündedir.
      // Seed'de aynı değerleri paylaşan eski günler olabilir, iddialar bu yüzden ilk satıra bakar.
      const latest = page
        .getByRole('region', { name: 'Gönderdiğin raporlar' })
        .getByRole('row')
        .nth(1)
      await expect(latest.getByRole('cell', { name: `${protein} g`, exact: true })).toBeVisible()
      await expect(latest.getByRole('cell', { name: `${carb} g`, exact: true })).toBeVisible()
      await expect(latest.getByRole('cell', { name: `${fat} g`, exact: true })).toBeVisible()
    }
  )

  test('geçersiz değer (su = 25 L) doğrulama hatası gösterir ve kayıt oluşmaz', async ({
    page,
  }) => {
    await page.getByLabel('Su (litre)').fill('25')
    await page.getByRole('button', { name: /Raporu (gönder|güncelle)/ }).click()

    await expect(page.getByText('Su miktarı en fazla 20 litre olabilir.')).toBeVisible()
    await expect(page.getByText('Günlük veriler kaydedildi.')).not.toBeVisible()
  })
})
