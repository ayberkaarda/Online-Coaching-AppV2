// Mesajlaşma akışı: danışan <-> koç sohbeti (regresyon koruması).
//
// ARKA PLAN: `profiles_select` RLS politikası danışanın koçun profil satırını
// görmesine izin vermiyordu. Zincir: useCoachId() null döner -> MessagesTab'da
// chatPartnerId boş kalır -> danışan hiç sohbet edemez. Bu hata hiçbir testte
// yakalanmıyordu çünkü mesajlaşma akışı test edilmiyordu.
// `supabase/migrations/20260816100000_fix_rls_visibility.sql` bunu düzeltti.
// Bu dosyadaki testler politika tekrar daralırsa (veya chatPartnerId çözümü
// başka bir şekilde bozulursa) kırmızı vermelidir.

import { TEST_USERS, clientNavigation, login, loginAsCoach, openClient } from './fixtures'
import { expect, resource, test } from './resource-lock'

// Date.now() yerine testin kendi ürettiği rastgele sayı: paralel/tekrarlanan
// koşularda mesaj metinleri çakışmasın.
const randomSuffix = (): number => Math.floor(Math.random() * 1_000_000_000)

test.describe('Mesajlaşma Akışı', () => {
  test(
    'danışan koça mesaj gönderebiliyor ve koç realtime yanıt verebiliyor',
    // İZOLASYON: client1 <-> koç sohbet dizisine YAZAR. Mesajlar benzersiz metin
    // taşıdığı için içerik çakışması olmaz; kilidin asıl görevi AC-2.2 SÜRE
    // ÖLÇÜMÜNÜ korumak: kilit olmadan aynı test chromium + Mobile Chrome'da eş
    // zamanlı koşuyor, aynı realtime kanalını ve aynı sekme çiftini yükleyip
    // ölçümü kendi ikizinin gürültüsüyle bozuyordu. İDDİA (< 2 sn) AYNEN DURUYOR.
    { annotation: resource('messages:client1') },
    async ({ page, browser }) => {
      // --- 1) Danışan olarak giriş yap ve "Sohbet" bölümüne geç ---
      await login(page, TEST_USERS.client)
      await clientNavigation(page)
        .getByRole('link', { name: /Sohbet/ })
        .click()

      // "Gönder" butonu sayfada tek başına değil: sayfa genelinde başka formlarda
      // (ör. koç tarafında bildirim formu) da aynı metinli buton olabilir, bu yüzden
      // ana bölümün içine kapsanır (strict-mode ihlalini önler).
      const tabPanel = page.getByRole('main')
      const messageInput = tabPanel.getByLabel('Mesajınız')
      const sendButton = tabPanel.getByRole('button', { name: 'Gönder' })

      // Sohbet arayüzü gerçekten kullanılabilir olmalı: giriş alanı ve gönder
      // butonu görünür olmalı, "kişi bulunamadı" hatası (eski bug'ın belirtisi)
      // görünmemeli.
      await expect(messageInput).toBeVisible()
      await expect(sendButton).toBeVisible()
      await expect(page.getByText('Sohbet edilecek kişi bulunamadı.')).not.toBeVisible()

      const clientMessage = `E2E mesaj ${randomSuffix()}`
      await messageInput.fill(clientMessage)
      // Metin girildikten sonra gönder butonu etkin (disabled değil) olmalı.
      await expect(sendButton).toBeEnabled()
      await sendButton.click()

      // Gönderim sonrası hata toast'ı görünmemeli (eski bug'da RLS nedeniyle
      // chatPartnerId boş kalıp bu hatayı üretiyordu).
      await expect(page.getByText('Sohbet edilecek kişi bulunamadı.')).not.toBeVisible()

      const clientChatLog = page.getByRole('log', { name: 'Mesajlar' })
      const clientOwnMessage = clientChatLog.locator('li').filter({ hasText: clientMessage })
      await expect(clientOwnMessage).toBeVisible()
      // MessagesTab.tsx: kendi mesajların li'si sr-only "Sen: " önekiyle işaretlenir
      // ve `justify-end` ile sağa hizalanır.
      await expect(clientOwnMessage).toContainText('Sen:')

      // --- 2) Koç ikinci bir tarayıcı bağlamında giriş yapıp danışanı seçsin ---
      const coachContext = await browser.newContext()
      try {
        const coachPage = await coachContext.newPage()
        await loginAsCoach(coachPage)

        // supabase/seed.sql: client1@example.com -> "Ahmet Yılmaz". Arama ile
        // filtreleyip seç; ".last()" kullanılır çünkü current_streak === 0 olan
        // danışanlar ayrıca "Acil İlgilenilmesi Gerekenler" hızlı erişim
        // panelinde de aynı aria-label ile tekrar görünebilir (DashboardTabs.tsx)
        // — asıl "Danışan Yönetimi" listesindeki buton DOM'da her zaman sonda yer alır.
        //
        // TÜRKÇE İ/ı TUZAĞI: "Danışan Ara" noktasız ı içeriyor; etiket metni
        // kaynaktan (DashboardTabs.tsx sr-only label) birebir kopyalandı,
        // `/i` bayraklı regex kullanılmadı.
        await openClient(coachPage, 'Ahmet Yılmaz')

        await coachPage.getByRole('tab', { name: /sohbet/i }).click()

        // Koç tarafında da "Gönder" sayfada tek olmayabilir (ör. bildirim formu),
        // bu yüzden aktif sekme paneliyle kapsanır.
        const coachTabPanel = coachPage.getByRole('tabpanel')

        const coachChatLog = coachPage.getByRole('log', { name: 'Mesajlar' })
        const coachSeesClientMessage = coachChatLog.locator('li').filter({ hasText: clientMessage })
        await expect(coachSeesClientMessage).toBeVisible()
        // Koç tarafında bu danışanın mesajı "Karşı taraf: " öneki ile işaretlenir.
        await expect(coachSeesClientMessage).toContainText('Karşı taraf:')

        // --- 3) Koç yanıtlasın ---
        const coachReply = `E2E yanit ${randomSuffix()}`
        const coachInput = coachTabPanel.getByLabel('Mesajınız')
        const coachSendButton = coachTabPanel.getByRole('button', { name: 'Gönder' })
        await expect(coachInput).toBeVisible()
        await expect(coachSendButton).toBeVisible()

        await coachInput.fill(coachReply)
        await expect(coachSendButton).toBeEnabled()
        // AC-2.2: "İki tarayıcı sekmesi arasında mesaj < 2 sn'de realtime düşer."
        // Zamanlayıcı GÖNDER'e tıklanan anda başlar (Faz 2b ölçümü: INSERT 78-934
        // ms, bkz. supabase/README.md §4h "Realtime") — aşağıdaki `toBeVisible()`
        // otomatik polling ile koşulun sağlandığı ANDA döner, sabit bir bekleme
        // (`waitForTimeout`) DEĞİLDİR; ölçülen süre gerçek realtime gecikmesidir.
        const sendClickedAt = Date.now()
        await coachSendButton.click()

        const coachOwnReply = coachChatLog.locator('li').filter({ hasText: coachReply })
        await expect(coachOwnReply).toBeVisible()
        await expect(coachOwnReply).toContainText('Sen:')

        // --- 4) Danışanın sayfasında (ilk bağlam) yanıt realtime belirmeli ---
        // expect(...).toBeVisible() otomatik olarak bekler (polling); waitForTimeout kullanılmaz.
        const clientSeesReply = clientChatLog.locator('li').filter({ hasText: coachReply })
        await expect(clientSeesReply).toBeVisible()
        const deliveredAfterMs = Date.now() - sendClickedAt
        await expect(clientSeesReply).toContainText('Karşı taraf:')

        // AC-2.2'nin kendisi: koçun GÖNDER'e tıklamasından danışanın (ayrı tarayıcı
        // bağlamı, ayrı sekme) yanıtı GÖRMESİNE kadar geçen süre 2 sn'nin altında
        // olmalı. Bu ölçüm ağ/DB gidiş-dönüşünü VE React render'ını kapsar —
        // supabase/README.md §4h'deki 78-934 ms sunucu-taraflı ölçümden daha geniş
        // (ve daha gerçekçi) bir üst sınırdır.
        // eslint-disable-next-line no-console -- AC-2.2 ölçümü CI/yerel çıktıda görünür kalsın diye kasıtlı.
        console.log(`[AC-2.2] koç -> danışan realtime teslim: ${deliveredAfterMs} ms`)
        expect(deliveredAfterMs).toBeLessThan(2000)
      } finally {
        await coachContext.close()
      }
    }
  )

  test(
    'an answer from the queue survives a reload in its undo window and arrives once',
    { annotation: resource('messages:client1') },
    async ({ page, browser }) => {
      await login(page, TEST_USERS.client)
      await clientNavigation(page)
        .getByRole('link', { name: /Sohbet/ })
        .click()
      const question = `E2E soru ${randomSuffix()}`
      await page.getByLabel('Mesajınız').fill(question)
      await page.getByRole('main').getByRole('button', { name: 'Gönder' }).click()
      const clientLog = page.getByRole('log', { name: 'Mesajlar' })
      await expect(clientLog.locator('li').filter({ hasText: question })).toContainText('Sen:')

      const coachContext = await browser.newContext()
      try {
        const coachPage = await coachContext.newPage()
        // The page asks before it closes while an answer is on its way.
        coachPage.on('dialog', (dialog) => void dialog.accept())
        await loginAsCoach(coachPage)
        await coachPage.goto('/?kind=message')
        await coachPage
          .getByRole('button', { name: /Ahmet Yılmaz/ })
          .first()
          .click()
        await expect(coachPage.getByText(question).last()).toBeVisible()

        const answer = `E2E cevap ${randomSuffix()}`
        await coachPage.getByLabel('Ahmet için yanıtın').fill(answer)
        await coachPage.getByRole('button', { name: 'Gönder, sıradakine geç' }).click()
        await coachPage.reload()

        const received = clientLog.locator('li').filter({ hasText: answer })
        await expect(received).toHaveCount(1)
        const stored = (): Promise<string[]> =>
          coachPage.evaluate(() =>
            Object.keys(sessionStorage).filter((key) => key.startsWith('coach-outbox:'))
          )
        await expect.poll(stored).toEqual([])
        await coachPage.reload()
        await expect(coachPage.getByRole('main').getByRole('heading').first()).toBeVisible()
        await page.reload()
        await clientNavigation(page)
          .getByRole('link', { name: /Sohbet/ })
          .click()
        await expect(received).toHaveCount(1)
      } finally {
        await coachContext.close()
      }
    }
  )

  test('koç danışan seçmeden sohbet arayüzünü kullanamıyor', async ({ page }) => {
    await loginAsCoach(page)
    await page.goto('/clients')
    await expect(page.getByLabel('Danışan ara')).toBeVisible()
    await expect(page.getByRole('tab', { name: /sohbet/i })).toHaveCount(0)

    await expect(page.getByLabel('Mesajınız')).toHaveCount(0)
  })
})
