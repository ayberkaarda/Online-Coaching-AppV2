# E2E Testleri (Playwright)

Bu klasördeki testler gerçek bir Supabase örneğine ve seed verisine ihtiyaç duyar; birim testlerinin aksine mock kullanmazlar.

> **Kural:** E2E kaynak dosyalarına anahtar/secret sabit yazılmaz — hepsi `process.env`'den
> (gerekirse `apps/web/.env.local`'dan) okunur; aksi hâlde CI'ın gitleaks adımı push'u kırar.

## Önkoşullar

1. Yerel Supabase yığınını başlatın:
   ```
   npx supabase start
   ```
2. Migration'ları uygulayıp seed verisini yükleyin:
   ```
   npx supabase db reset
   ```
   Bu komut `supabase/seed.sql` dosyasını çalıştırır ve şu demo hesapları oluşturur (parola hepsi için `Passw0rd!23`):
   - `coach@example.com` (koç / coach)
   - `client1@example.com` (danışan / client)
   - `client2@example.com` (danışan / client)
3. `.env.local` dosyasının doldurulmuş olduğundan emin olun (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` vb.). Uygulama sunucusunun **yerel** Supabase yığınına (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` ve o yığının anon key'i) bağlı olması gerekir — uzak/staging bir projeye bağlıysa seed kullanıcıları bulunamaz ve girişler başarısız olur.
4. Yerel Supabase'de e-posta/parola girişinin (`auth.email`) etkin olduğunu doğrulayın:
   ```
   curl http://127.0.0.1:54321/auth/v1/settings -H "apikey: <ANON_KEY>"
   ```
   Yanıtta `"external": { "email": true, ... }` görmelisiniz. `false` ise `supabase/config.toml`'daki `[auth.email]` bölümü devre dışı demektir ve **tüm** giriş gerektiren testler `page.waitForURL('/')` adımında timeout ile başarısız olur (bu, test locator'larıyla ilgili değildir — düzeltme `supabase/config.toml`/altyapı tarafında yapılmalı, bu klasörün kapsamı dışındadır).

## Çalıştırma

```
pnpm run test:e2e
```

`playwright.config.ts`, `pnpm run build && pnpm run start` ile uygulamayı otomatik ayağa kaldırır (`webServer`). Sunucu zaten `localhost:3000`'de çalışıyorsa (`reuseExistingServer`) yeniden başlatılmaz.

**Yerelde tam paket ara sıra kırmızı çıkıyorsa:** `playwright.config.ts`'teki
worker tavanı (`localWorkers`) ölçülerek seçilmiş en yüksek değerdir, ama
"her zaman 54/54" GARANTİSİ vermez — kapsamlı teşhis (ürün hızı, video kaydı,
OneDrive I/O sırayla ölçülüp elendi, bkz. o dosyadaki yorum) hâlâ açıklanamayan
bir yerel-çalıştırma-ortamı maliyeti olduğunu gösteriyor. Aynı başarısızlığı
tekrar tekrar görüyorsanız ve zaman kaybetmek istemiyorsanız:

```
CI=1 pnpm exec playwright test
```

Bu, CI'ın kullandığı `workers: 1, retries: 2` yapılandırmasını yerelde
çalıştırır (daha yavaştır ama şimdiye kadar HER ZAMAN 54/54 verdi).

## Test kullanıcılarını özelleştirme

Varsayılan e-posta/parola değerleri `supabase/seed.sql`'den alınır. Farklı bir ortamda (ör. staging) çalıştırmak için env değişkenleriyle geçersiz kılabilirsiniz:

```
E2E_CLIENT_EMAIL=baska-danisan@example.com
E2E_COACH_EMAIL=baska-koc@example.com
E2E_PASSWORD=BaskaParola123!
```

## CI Uyarısı

Bu testler **canlı bir Supabase örneği** gerektirir. CI ortamında Supabase ayağa kaldırılmadan veya seed verisi yüklenmeden çalıştırılırsa (`supabase db reset` atlanırsa) tüm testler başarısız olur — giriş yapılacak kullanıcılar veritabanında bulunmayacaktır. CI pipeline'ına Supabase servislerini başlatan ve seed uygulayan bir adım eklemeden bu testleri çalıştırmayın.

## Koç oturumu ve zorunlu ikinci faktör (ZORUNLU okuma)

`supabase/migrations/20260819120000_mfa_aal2_gate.sql` (ADR-0026) 14 tabloya RESTRICTIVE bir politika kurdu:

```
not is_coach() or (select auth.jwt() ->> 'aal') = 'aal2'
```

Parolayla yapılan **her** giriş `aal1` verir. Yani koç kimliğiyle koşan bir test düz `login(page, TEST_USERS.coach)` kullanırsa **hiçbir danışan verisi göremez** — ve testler patlamak yerine boş ekranlarla "geçiyor" gibi görünebilir. Koç kimliğiyle koşan her test **`loginAsCoach(page)`** kullanmalıdır.

**Danışan tarafına dokunulmadı ve dokunulmamalı.** Politikanın `not is_coach()` dalı danışan için her zaman `true` döner; danışan testleri `aal1`'de kalır. Yeşil kalmaları, kapının danışanı etkilemediğinin kanıtıdır.

### Nasıl çalışıyor

1. **`global-setup.ts` → `ensureCoachTotpFactor()`** — koç hesabında doğrulanmış bir TOTP faktörü yoksa kurar (`enroll` + `challenge` + `verify`, `otplib` ile gerçek RFC 6238 kodu). Secret'ı `apps/web/.e2e-coach-totp.json` dosyasına yazar (`.gitignore`da).
2. **`global-setup.ts` → `createCoachAal2State()`** — koç için **tek** bir tarayıcı oturumu açar, uygulamanın kendi `/profile#guvenlik` ekranından seviye yükseltir ve `storageState`i `os.tmpdir()/my-coaching-appv2-e2e-locks/coach-aal2-state.json` dosyasına alır.
3. **`loginAsCoach(page)`** — o cookie'leri test bağlamına kopyalar ve `/`'e gider. Giriş formunu sürmez.

### Neden her testte step-up yapılmıyor (ÖLÇÜLDÜ)

GoTrue, başarılı bir MFA doğrulamasında kullanıcının **diğer tüm oturumlarını iptal ediyor**. Ham `fetch` ile ölçüm (aynı kullanıcı, üç oturum):

```
before verify   200 200 200      (/user)
verify          200
after  verify   403 403 200      (session_not_found)
```

Her koç testinde step-up yapılan ilk tasarımda tam paket koşusunda 5 test bu yüzden düştü: paralel worker'lar birbirinin oturumunu öldürüyordu (PostgREST sorguları JWT'yi durum tutmadan doğruladığı için bir süre çalışmaya devam eder, ama uygulamanın `/user` çağrısı 403 alır ve arayüz kullanıcıyı `/login`'e atar). Bu yüzden koşu başına **tek** doğrulama yapılır.

### Secret kaybolursa / faktör elle kurulursa

Doğrulanmış bir faktörü silmek `aal2` gerektirir, `aal2` de o faktörün secret'ını — yani test kendini kurtaramaz. `global-setup` bu durumda ne yapılacağını söyleyen bir hata basar. İki çıkış yolu:

```
# 1) secret elinizdeyse
E2E_COACH_TOTP_SECRET=<base32-secret> pnpm run test:e2e

# 2) yerelde faktör satırını silin (yalnızca koç hesabının faktörleri)
docker exec supabase_db_my-coaching-app psql -U postgres -d postgres -c   "delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'coach@example.com');"
```

**Ön koşul:** yerel GoTrue'da TOTP açık olmalı (`supabase/config.toml` → `[auth.mfa.totp] enroll_enabled/verify_enabled = true`). Env değişkenleri konteyner oluşturulurken sabitlendiği için ayar sonradan eklendiyse yığının `supabase stop && supabase start` ile yeniden kurulması gerekir.

## İzolasyon: paylaşılan kaynak kilidi (ZORUNLU okuma)

Bu paket **tek bir veritabanına** ve seed'deki **sabit iki danışan hesabına** karşı koşar. Eş zamanlılık iki boyutludur:

1. `fullyParallel: true` — farklı spec dosyaları (ve dosya içi testler) ayrı worker'larda aynı anda koşar.
2. `projects: [chromium, 'Mobile Chrome']` — **her spec dosyası aynı anda iki kez** koşar, aynı hesaplara yazarak.

Bazı yazma işlemleri "tüm kaydı değiştir" semantiğindedir (`save_workout_plan` RPC'si planın **yedi gününü birden** yeniden yazar), bu yüzden **benzersiz metin üretmek yetmez**: A testinin yazdığını B testi tamamen ezer. Bu gerçekten yaşandı — `plans.spec.ts` `"E2E Antrenman ..."` beklerken `workout.spec.ts`'in `"1. E2E Gym ... - 2x5"` satırını okudu.

**Kural:** paylaşılan bir satıra/kayda **yazan** her test, dokunduğu mantıksal kaynağı ilan eder:

```ts
import { expect, resource, test } from './resource-lock'

test(
  'koç planı kaydeder ...',
  { annotation: resource('workout-plan:client1') },
  async ({ page }) => {
    /* ... */
  }
)

// Birden fazla kaynak:
test('...', { annotation: [resource('a:client2'), resource('b:client2')] }, async () => {})
```

- `tests/e2e/resource-lock.ts` içindeki otomatik fixture, test gövdesi başlamadan bu kaynakları **süreçler ve projeler arası** dışlamalı kilitler, test bitince (geçti/düştü/timeout fark etmez) bırakır.
- Anahtar sözleşmesi: `<kaynak>:<hesap>` — ör. `nutrition-plan:client2`. **Aynı satıra yazan iki test aynı anahtarı kullanmalıdır.**
- Kaynak ilan etmeyen (salt okunur) testler kilit almaz ve **tam paralel koşmaya devam eder**.
- Kilitler `os.tmpdir()` altında atomik `mkdir` ile tutulur; kilitler her zaman **sıralı** alınır, bu yüzden deadlock yapısal olarak imkânsızdır.

**`retries` ile flake bastırmayın.** Yeniden deneme çakışmayı gizler (ve gerçek bir regresyonu da gizleyebilir); doğru araç kaynak kilididir. Yerel `workers` tavanı (`playwright.config.ts`) yalnızca **sunucu doygunluğu** içindir, veri çakışması için değildir.

## Tuzak: `numeric` kolonların JSON gidiş-dönüşü sondaki sıfırı atar

`form_checks.current_weight` gibi `numeric(6,2)` kolonlar PostgREST'ten **JSON sayısı** olarak döner ve JS sondaki sıfırı atar: DB'deki `274.00` arayüze `274` basılır. Testin ürettiği `"274.0"` dizesiyle locator eşleşmesi bu yüzden kırılır. Rastgele ondalıklı değer üretirken **ondalık haneyi 1-9 arasında tutun** (bkz. `form-check.spec.ts`) — iddiayı gevşetmek yerine gidiş-dönüşü kayıpsız yapın.

## Kural: ekrandaki toplam/sayaç değerlerine MUTLAK iddia yazma

Dashboard'daki toplam/sayaç metinleri (ör. "gerçekleşen / hedef kcal", "N ölçüm
günü kayıtlı") **yerel veritabanında koşular arası birikir** — önceki
(başarısız/yarım kalmış dahil) koşulardan kalan satırlar toplama girer. Testin
kendi eklediği kaydın ekrandaki toplamın TAMAMI olduğunu varsayan bir iddia
(`` `${x} / ${y} kcal` `` gibi) er ya da geç kırılır (ölçülen örnek:
`nutrition.spec.ts`, kalıntı 800 kcal varken test 400 kcal bekledi).

**Kural:** eylemden ÖNCE değeri OKU, eylemi yap, sonra "önceki + beklenen artış"
(delta) iddia et — iddianın kendisini ZAYIFLATMA, yalnızca doğru şeyi ölç.
Referans desen: `supabase/tests/rls.test.sql` senaryo 12/77,
`tests/e2e/progress.spec.ts` (`readMeasuredDays`) ve `tests/e2e/nutrition.spec.ts`
(`readActualKcal`).

Testin kendi ürettiği BENZERSİZ bir değere bakan iddialar (ör. rastgele
üretilmiş açıklama/plan metni, `toHaveCount(1)`/`toHaveCount(2)` gibi belirli
bir benzersiz metinle FİLTRELENMİŞ sayımlar) bu kuralın kapsamı DIŞINDADIR —
kırılgan olan, testin ürettiği veriden BAĞIMSIZ bir toplam/sayaca mutlak değer
iddia etmektir.

## Artık temizliği: `pnpm run db:clean-e2e`

Yukarıdaki delta kuralı testi **doğru** yapar; bu script veritabanını **temiz** tutar. İkisi birbirinin yerine geçmez.

```
pnpm run db:clean-e2e                     # DENEME — hiçbir şey silinmez, ne silineceğini listeler
pnpm run db:clean-e2e --yes               # GERÇEK silme
pnpm run db:clean-e2e --yes --skip-storage
node scripts/clean-e2e-data.mjs --help
```

Bayraklardan önce `--` AYIRICISI YOKTUR: npm onu yutuyordu, pnpm ise script'e OLDUĞU GİBİ
iletiyor ve `parseArgs` bunu `Bilinmeyen seçenek: --` diye reddediyor.

`scripts/clean-e2e-data.mjs`, koşular arası biriken E2E satırlarını (`E2E ` işaretli beslenme/antrenman/mesaj/bildirim/onay kayıtları, form check'ler ve uygulama tarafından yüklenmiş poz fotoğrafları) siler. Ne zaman koşturulur: **tam paketi çalıştırmadan önce** ve bir koşu yarıda kaldığında.

Dört yapısal koruması vardır:

1. **Varsayılan `--dry-run`.** Bayrak olmadan hiçbir şey silinmez (proje kuralları — aracın var olması onu çalıştırma onayı değildir).
2. **Yalnızca yerel.** Hedef `127.0.0.1` / `localhost` değilse script **hiçbir istek atmadan** çıkar. `pnpm exec dotenv -e .env.hosted.local -- node scripts/clean-e2e-data.mjs --yes` bile reddedilir.
3. **Seed'e dokunmaz.** Ölçütler tablo tablo belirlenmiştir ve hiçbiri `supabase/seed.sql`'in yazdığı bir satırı seçmez; ölçüt belirlenemeyen tablolar (`daily_logs`, plan tabloları — hepsi "tümünü değiştir" semantiğindedir, satır biriktirmez) **kapsam dışıdır** ve gerekçesiyle raporlanır. `tests/unit/clean-e2e-data.test.ts` bunu gerçek seed satırlarıyla kilitler.
4. **Koruma sayaçları.** `profiles` / `exercises` / `food_database` / plan tabloları silme öncesi ve sonrası sayılır; biri bile değişirse script hata koduyla biter.

Seed verisini tam olarak geri getirmek (ör. plan içeriği E2E metnine ezildiyse) hâlâ `npx supabase db reset` işidir — bu script onun yerine geçmez, aralarındaki her şeyi temiz tutar.

## Tuzak: Türkçe İ/ı case-insensitive eşleşme

Türkçe metin içeren locator'larda **case-insensitive regex (`/i` bayrağı) kullanmayın** — `Ş`, `Ğ`, `Ü`, `Ö`, `Ç` gibi standart aksanlı harfler için JS'in case-folding'i doğru çalışır, ama **İ (U+0130, noktalı büyük I)** ve **ı (U+0131, noktasız küçük i)** için ÇALIŞMAZ:

- `"ŞİFRE".toLowerCase()` → `"şi̇fre"` üretir: `i`'den sonra görünmez bir **U+0307 COMBINING DOT ABOVE** karakteri eklenir. Yani "İ"nin JS'teki (Türkçe olmayan, yerel ayardan bağımsız) küçük hali düz `i` DEĞİLDİR.
- ECMAScript'in case-insensitive regex `Canonicalize` algoritması da aynı şekilde davranır: `/şifre/i` deseni `ŞİFRE` metnindeki `İ` ile **asla eşleşmez**, çünkü İ'nin canonicalize edilmiş hali kendisidir (`İ`), pattern'deki düz `i`'nin canonicalize edilmiş hali ise ASCII `I`'dir (`İ ≠ I`).
- Bu, `tests/e2e/fixtures.ts`'teki `login()` fonksiyonunda gerçek bir hataya yol açmıştı: `page.getByLabel(/şifre/i)` giriş sayfasındaki `ŞİFRE` etiketiyle hiçbir zaman eşleşmiyordu ve bu tek satır **12 testin tamamını** `beforeEach`/`login()` üzerinden bozuyordu.

**Kural:** İ veya ı içeren herhangi bir metni eşlerken:

- Erişilebilir etiket/rol için **birebir metin** kullanın: `page.getByLabel('ŞİFRE')`, `page.getByRole('button', { name: 'GİRİŞ YAP' })` — bu en dayanıklı yöntemdir.
- Regex kullanmanız gerekiyorsa `i` bayrağını KOYMAYIN ve kaynaktaki harfleri birebir (aynı Unicode kod noktasıyla) kopyalayın, ör. `/çıkış yap/` (`i` bayrağı yok, `ı` kaynaktan birebir kopyalanmış).
- İ/ı içermeyen metinlerde (`Duyurular`, `Beslenme`, `Antrenman`, `Sohbet`, `Form Check`, `Günlük Veriler` — bunların hiçbiri İ/ı içermez, `ü` gibi standart aksanlı harfler güvenlidir) `/i` bayraklı regex kullanmaya devam edebilirsiniz.
- Şüpheye düşerseniz, kaynak bileşeni (`src/app/**`, `src/components/**`) açıp metni kod düzenleyiciden birebir kopyalayın — elle yazmayın.
