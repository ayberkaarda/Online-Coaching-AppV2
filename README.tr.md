<div align="center">

# Sarmal

**Web ve mobil için birebir fitness koçluğu platformu: koç bekleyen formları, onayları, mesajları ve sessiz danışanları tek sıradan yürütür, danışan koçun onayladığı programla çalışır, erişim kurallarının tamamı PostgreSQL'dedir.**

[English](README.md) | Türkçe

[![CI](https://github.com/ayberkaarda/Online-Coaching-AppV2/actions/workflows/ci.yml/badge.svg)](https://github.com/ayberkaarda/Online-Coaching-AppV2/actions/workflows/ci.yml)
[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-blue.svg)](LICENSE.txt)

<img src="docs/images/app/01-coach-queue.png" alt="Koç sırası: solda bekleyen on iş, ortada iki fotoğraflı seçili form check, sağda danışanın sayıları" width="900">

</div>

> **Portfolyo projesi.** 2.0.0 sürümü tamamlandı: web uygulaması, mobil uygulama, planlama servisi ve veritabanı. Herkese açık bir sunucuda çalışmıyor ve gerçek kullanıcısı yok. Bkz. [Proje durumu](#proje-durumu).

**Bakmaya değer:**

- **Koçun ikinci doğrulama adımı veritabanında aranıyor.** Tarayıcı Supabase ile doğrudan konuştuğu için web tarafındaki bir kontrol atlanabilirdi. 20 tablodaki `RESTRICTIVE` satır güvenliği politikası, koçun oturumu TOTP'den geçmemişse (`aal2`) hiçbir satır döndürmez; bu bilgi okunamazsa da döndürmez ([ADR-0026](docs/adr/0026-totp-mfa-ve-aal2-kapisi.md)).
- **Yarım silinmiş hesap yok.** Supabase saklanan dosyaların SQL ile silinmesine izin vermez, yani dosyalar ve satırlar aynı işlemde silinemez. Bu yüzden `delete_account()`, kişiye ait tek bir dosya kalmışsa hiçbir şeyi silmez ([ADR-0025](docs/adr/0025-hesap-silme-ve-service-role-sunucu-yolu.md)).
- **Rıza, yazma işleminin içinde aranıyor.** Etkinlik kaydının tek yolu `record_activity()` ve rıza yoksa hata veriyor. Rıza geri alınınca eski kayıtlar aynı işlemde siliniyor. Koç etkinliği gün olarak görür, saat olarak göremez; çağırdığı fonksiyon saat döndüremez.
- **Antrenman, bağlantı kopsa da kaybolmuyor.** Her set, bağlantı olsun olmasın telefondaki SQLite kuyruğundan geçiyor. Kimlikler telefonda üretildiği için yinelenen gönderim zararsız; reddedilen bir kayıt yalnızca kendi antrenmanını bekletiyor ([senkron protokolü](docs/mobile/sync-protocol.md)).
- **Ağırlık önerileri dayanağını gösteriyor.** [`packages/domain`](packages/domain) içindeki saf bir fonksiyon, tamamlanan antrenmanları planla karşılaştırıyor ve dayandığı setleri gösteriyor. Koç kabul etmeden hiçbir şey değişmiyor; eskimiş bir plana verilen karar reddediliyor ([ADR-0034](docs/adr/0034-koc-is-sirasi-agirlik-onerisi-ve-push.md)).
- **İş sırası tablo değil, sorgu.** `coach_queue()` o anda bekleyenleri birleştiriyor; veriyle uyumu bozulabilecek ayrı bir görev listesi yok.
- **Bildirimler mesaj metni taşımıyor.** Veritabanından yalnızca alıcı ve olay türü çıkıyor; danışanın koça yazdığı bildirim sağlayıcısına hiç ulaşmıyor ([kurulum](docs/ops/push-notifications.md)).
- **Canlı veriye yanlışlıkla yazmaya karşı koruma.** `ALLOW_HOSTED_TARGET=1` verilmedikçe sunucu, barındırılan bir Supabase adresini reddediyor. Koruma `NODE_ENV` değerine bilerek bakmıyor, çünkü tehlikeli durum tam da yerelde alınan üretim derlemesi ([ADR-0020](docs/adr/0020-hosted-senkronizasyon-stratejisi.md)).

## Özellikler

**Koç için, web ve mobilde**

- **Sıra.** Bekleyen her şey, en eskisi üstte. Yanıtla, sıradakine geç ya da sonraya bırak.
- **Danışan sayfası.** Kilo eğilimi, antrenman haftası, beslenme, formlar ve sohbet bir arada.
- **Onaylar.** Program taslağı, koç onayladıktan sonra danışanın programı olur.
- **Ağırlık önerileri.** Hareket başına kabul ya da ret, dayanağı yanında.

**Koç için, webde**

- **Antrenman programları.** Sürümlü haftalık programlar, deload haftalı periyodizasyon blokları, teknik videoları ve programı birden çok danışana kaydetme.
- **Beslenme planları** ve makro hedefleri, **duyurular**, danışan daveti, hesabı pasifleştirme ve şifre yenileme bağlantısı. Koç hiçbir zaman danışan olarak giriş yapamaz.

**Danışan için, web ve mobilde**

- **Bugün.** Açık antrenman, öğünler, okunmamış mesaj ve bekleyen form tek ekranda.
- **Antrenman.** Ağırlık, tekrar ve RPE ile setler, geçen seferki değerler ve hedef ağırlık.
- **Form check.** Kilo, ön ve arka fotoğraf, koçun yanıtı.
- **İlerleme.** Kilo ve ölçüler; fotoğraf karşılaştırma webde.
- **Sohbet.** Anlık, okundu bilgisiyle.

**Danışan için, webde**

- **Program taslakları.** Sabit kurallarla (bölünme, seviye, BMR, TDEE, makro dağılımı) hazırlanan antrenman ve beslenme taslakları; koçun onayına gider.
- **Kendi verisi.** Etkinlik kaydının tamamı, rıza, isteğe bağlı ikinci doğrulama adımı ve kalıcı hesap silme.

Kapsam dışı: tek kurulumda birden çok koç ([ADR-0007](docs/adr/0007-tek-kocluk-model.md)), ödeme ve dil modelinin yazdığı programlar. Kurallar açıklanabilir, sınanabilir ve sağlık verisini sistemin dışına çıkarmaz.

## Mimari

```mermaid
flowchart LR
  subgraph Istemciler["İstemciler"]
    WEB["Web uygulaması<br/>Next.js, React"]
    MOB["Mobil uygulama<br/>Expo, SQLite kuyruğu"]
  end
  subgraph Paketler["Ortak paketler"]
    API["api-client<br/>sorgular ve yazmalar"]
    DOM["domain<br/>antrenman kuralları"]
  end
  subgraph Sunucu["Next.js sunucusu"]
    ROUTES["API uçları<br/>istek sınırı, CSP, kota"]
  end
  subgraph Supabase
    PG[("PostgreSQL 17<br/>satır güvenliği")]
    AUTH["Auth + TOTP"]
    ST["Storage<br/>özel alanlar"]
    RT["Realtime"]
    FN["push-dispatch<br/>edge fonksiyonu"]
  end
  PLAN["Planlama servisi<br/>FastAPI, kural tabanlı"]
  EXPO["Expo bildirim servisi"]

  WEB --> API
  MOB --> API
  WEB --> DOM
  MOB --> DOM
  API -- "kullanıcı oturumu" --> PG
  API -- "imzalı adresler" --> ST
  API --> RT
  WEB --> ROUTES
  ROUTES -- "servis rolü, az sayıda uç" --> PG
  ROUTES -- "API anahtarı" --> PLAN
  PG -- "alıcı ve olay türü" --> FN
  FN --> EXPO
  EXPO -.-> MOB
  AUTH -. "kimlik ve aal bilgisi" .-> PG
```

Tarayıcı ve telefon, kullanıcının kendi oturumuyla doğrudan Supabase'e bağlanır. Next.js sunucusu yalnızca gizli anahtar gereken yerde devreye girer. Planlama servisine tarayıcıdan ulaşılamaz.

**Kritik yol: taslak nasıl programa dönüşür**

```mermaid
sequenceDiagram
  participant C as Danışan
  participant N as Next.js ucu
  participant P as Planlama servisi
  participant DB as PostgreSQL
  participant K as Koç (aal2)
  C->>N: hedef, bölünme, seviye
  N->>N: doğrula, günlük kotaya bak
  N->>P: API anahtarı ve istek kimliğiyle istek
  P-->>N: sabit kurallarla haftalık taslak
  N-->>C: taslak
  C->>DB: submit_program_for_approval()
  DB-->>K: coach_queue() içinde görünür
  K->>DB: approve_program()
  Note over DB: durum, yeni plan sürümü ve bildirim tek işlemde
  DB-->>C: anlık güncelleme
```

`@repo/api-client` Supabase istemcisini kendisi içe aktarmaz, uygulamadan alır; çünkü web oturumu çerezde, telefon güvenli depoda tutar ([ADR-0024](docs/adr/0024-api-client-supabase-enjeksiyonu.md)). Ayrıntılar [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) içinde.

## Ekran görüntüleri

Görünmez bir tarayıcıda, uydurma demo verisiyle çekildi; mobil ekranlar mobil uygulamanın web çıktısından alındı. Gerçek bir kişi yoktur.

### Koç sırası

On iş bekliyor. Seçili formda önceki ve yeni fotoğraf, danışanın notu ve yanıt için gereken sayılar var.

![Form check seçili koç sırası](docs/images/app/01-coach-queue.png)

### Koç sırası, koyu tema

Aynı ekran koyu temada.

![Koyu temada koç sırası](docs/images/app/01-coach-queue-dark.png)

### Danışan sayfası

Bu danışanda bekleyenler, antrenman haftası, kilo, beslenme ve yanında sohbet.

![Antrenman haftası ve sohbetle danışan sayfası](docs/images/app/02-coach-client.png)

### Antrenman programı

Haftalık program ve egzersiz kütüphanesi. Öneriler, bloklar ve teknik videoları kendi sekmelerinde.

![Haftalık program ve egzersiz kütüphanesi](docs/images/app/03-coach-training.png)

### Danışan: Bugün

Danışanın ilk sayfası: açık antrenman, öğünler, mesaj ve bitmiş işler.

![Danışanın Bugün sayfası](docs/images/app/04-client-today.png)

### Danışan: Antrenman

Hedef ağırlık, teknik videosu ve geçen seferki setler.

![Danışanın antrenman sayfası](docs/images/app/05-client-training.png)

### İlerleme

7, 30 ya da 90 günlük kilo ve ölçüler.

![Kilo grafiğiyle ilerleme sayfası](docs/images/app/06-client-progress.png)

### Beslenme

Günün öğünleri, koçun koyduğu makro hedefleriyle.

![Makro çubukları ve öğünlerle beslenme sayfası](docs/images/app/07-client-nutrition.png)

### Mobil: Bugün ve set girişi

Set ekranı bağlantı olmadan da çalışır.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/09-mobile-today.png" width="300" alt="Bugün"><br>Bugün</td>
    <td align="center"><img src="docs/images/app/10-mobile-set.png" width="300" alt="Set girişi"><br>Set girişi</td>
  </tr>
</table>

### Mobil: sohbet ve koç sırası

Koç aynı sırayı telefondan da yürütebilir.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/11-mobile-chat.png" width="300" alt="Sohbet"><br>Sohbet</td>
    <td align="center"><img src="docs/images/app/12-mobile-coach-queue.png" width="300" alt="Koç sırası"><br>Koç sırası</td>
  </tr>
</table>

### Mobil, koyu tema

Aynı ekranlar koyu temada.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/09-mobile-today-dark.png" width="300" alt="Bugün, koyu"><br>Bugün, koyu</td>
    <td align="center"><img src="docs/images/app/12-mobile-coach-queue-dark.png" width="300" alt="Koç sırası, koyu"><br>Koç sırası, koyu</td>
  </tr>
</table>

## Kurumsal kimlik

Ürünün adı _Sarmal_: koçluk hep aynı noktaya döner, ama her seferinde bir kat yukarıda. Görsel kimliğin adı **Sıra**: en uzun bekleyen en üsttedir, biten iş sıradakini açar.

![Sarmal logosu ve "Sıradaki hazır." sloganının bulunduğu paylaşım görseli](docs/images/design/share-image.png)

<table>
  <tr>
    <td align="center"><img src="docs/images/design/splash-light.png" width="240" alt="Mobil açılış ekranı, açık tema"><br>Mobil açılış, açık</td>
    <td align="center"><img src="docs/images/design/splash-dark.png" width="240" alt="Mobil açılış ekranı, koyu tema"><br>Mobil açılış, koyu</td>
  </tr>
</table>

- **Slogan.** "Sıradaki hazır."
- **Logo.** İki ucu içe kıvrılan, tek çizgiyle çizilmiş bir S ve yanında küçük harfli sarmal yazısı. 16 pikselden itibaren tek çizim yeter.
- **Renk.** Sıcak nötrler üzerinde tek mavi, `#2438D8`. Kontrast iki temada da testlidir.
- **Yazı.** Atkinson Hyperlegible Next; 0 ile O'yu, 1 ile l'yi ayrı çizer.

Kararlar [ADR-0033](docs/adr/0033-sira-kurumsal-kimligi-ve-tur-3.md) içinde. Görsellerin tamamı [`scripts/brand/`](scripts/brand) altındaki dosyalardan `node scripts/render-brand-assets.mjs` ile üretilir.

## Teknolojiler

| Alan             | Teknoloji                                                                   |
| ---------------- | --------------------------------------------------------------------------- |
| Web              | Next.js 16.5 (Turbopack), React 19.3, TypeScript 6, Tailwind CSS 4, Serwist |
| Mobil            | Expo SDK 58, React Native 0.88, Expo Router, SQLite                         |
| Ortak            | TanStack Query 5, Zod 4, pnpm workspaces, Turborepo                         |
| Veri             | Supabase: PostgreSQL 17, TOTP'li Auth, Storage, Realtime, edge fonksiyonu   |
| Planlama servisi | Python 3.15, FastAPI, Pydantic, uv                                          |
| Testler          | Vitest 5, Playwright, pytest, gerçek veritabanında SQL senaryoları          |
| CI               | GitHub Actions, semgrep, gitleaks, pnpm audit, pip-audit                    |

## Hızlı başlangıç

Node.js 24.19 veya yenisi, pnpm 10 ve Docker gerekir; planlama servisi için ayrıca Python 3.15 ve [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/ayberkaarda/Online-Coaching-AppV2.git
cd Online-Coaching-AppV2
pnpm install --frozen-lockfile

npx supabase start        # demo verili yerel veritabanı, kimlik doğrulama ve depolama
npx supabase status       # yerel adresi ve anahtarları yazar

cp apps/web/.env.example apps/web/.env.local   # yerel adresi ve anahtarları gir
pnpm run dev              # http://localhost:3000
```

Program taslakları için ikinci bir terminalde:

```bash
cd ai_backend
uv sync
uv run uvicorn app.main:app --reload   # http://localhost:8000/docs
```

Mobil uygulama için `apps/mobile/.env.example` dosyasını `apps/mobile/.env` olarak kopyala, aynı yerel adresi ve anahtarı gir, sonra `pnpm --filter mobile run start` komutunu çalıştır.

Demo hesaplar [`supabase/seed.sql`](supabase/seed.sql) içinde. Koç ilk girişte bir doğrulama uygulaması kurmak zorundadır. `npx supabase db reset` demo veriyi geri getirir ve **yereldeki tüm veriyi siler**.

Hepsini konteynerde çalıştırmak için: `docker compose up --build`, bkz. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Yapılandırma

Değişkenlerin tamamı açıklamalarıyla [`apps/web/.env.example`](apps/web/.env.example), [`apps/mobile/.env.example`](apps/mobile/.env.example) ve [`ai_backend/.env.example`](ai_backend/.env.example) içinde. En önemlileri:

| Değişken                         | Yer          | Anlamı                                                                                   |
| -------------------------------- | ------------ | ---------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`       | web          | Supabase adresi, tarayıcı paketine gömülür                                               |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | web          | Herkese açık anahtar; veriyi satır güvenliği korur                                       |
| `SUPABASE_SERVICE_ROLE_KEY`      | web sunucusu | Satır güvenliğini atlar. Asla `NEXT_PUBLIC_` öneki verme. Yoksa ilgili uçlar `503` döner |
| `ALLOW_HOSTED_TARGET`            | web sunucusu | Barındırılan bir Supabase projesiyle çalışmak için `1` olmalı                            |
| `AI_BACKEND_URL`                 | web sunucusu | Planlama servisinin adresi                                                               |
| `AI_BACKEND_API_KEY`             | web sunucusu | Üretimde zorunlu; planlama servisindeki `API_KEY` ile aynı değer                         |
| `EXPO_PUBLIC_WEB_URL`            | mobil        | Yüklenen fotoğrafları denetleyen web uygulamasının adresi. Yoksa form gönderilemez       |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | web          | Girişteki CAPTCHA'yı açar, [adımlar](docs/ops/sign-in-captcha.md). Boşsa kapalı          |
| `TRUSTED_PROXY_COUNT`            | web sunucusu | İstemci adresi için öndeki kaç vekil sunucuya güvenileceği. Varsayılan `0`               |

## Testleri çalıştırma

| Katman                                    | Komut                                  | Büyüklük          |
| ----------------------------------------- | -------------------------------------- | ----------------- |
| Birim ve bileşen (web, paketler)          | `pnpm run test`                        | 1.262 test        |
| Mobil mantık                              | `pnpm --filter mobile run test`        | 57 test           |
| Satır güvenliği                           | `pnpm run test:rls`                    | 171 senaryo       |
| Plan dönüştürme (SQL)                     | `pnpm run test:transform`              | 26 senaryo        |
| Uçtan uca (masaüstü ve telefon genişliği) | `pnpm run test:e2e`                    | 62 test           |
| Planlama servisi                          | `cd ai_backend && uv run pytest`       | en az %70 kapsama |
| Tip ve lint                               | `pnpm run type-check`, `pnpm run lint` |                   |

SQL ve uçtan uca testler yerel Supabase ister. Güvenlik senaryoları koçun, danışanın ve bir yabancının oturum bilgileriyle gerçek sorgular çalıştırır ve her birinin kaç satır gördüğünü sayar.

## CI

Her pull request'te altı iş çalışır: web, mobil, planlama servisi, uçtan uca, Docker derlemesi ve güvenlik taraması. `Required checks` ancak hepsi geçince yeşil olur. Uçtan uca iş boş bir veritabanıyla başlar ve bütün migration'ları uygular.

## Güvenlik notları

- **Yetki** satır güvenliğidir; her tabloda açık ve zorunludur. `anon` rolünün `public` şemasında hiçbir hakkı yoktur.
- **Oturum** webde çerezde, telefonda güvenli depodadır. İçerik güvenliği politikası her istekte yeni bir nonce kullanır.
- **Dosyalar** özeldir ve bir saat geçerli imzalı adreslerle okunur. Sohbet ekleri dosya adına göre değil içeriğe göre denetlenir.
- **Giriş**, aynı e-posta için 10 hatalı denemeden sonra 15 dakika kilitlenir.
- **Günlüklere** belirteç, anahtar veya e-posta yazılmaz.

Denetim ve tehdit modeli [docs/security/](docs/security) altında. Bir açık bulursan ayrıntı yazmadan bir issue aç ve özel iletişim iste.

## Proje durumu

2.0.0 sürümünün özellikleri tamamlandı. Eski sürümler ve değişiklikler [Releases](https://github.com/ayberkaarda/Online-Coaching-AppV2/releases) sayfasında.

### Bilinen sınırlar

- **Gerçek telefonda denenmedi.** Mobil ekranlar tarayıcıda, önceki bir sürüm de Android emülatöründe denendi. Kamera, titreşim, bildirimler ve uygulama simgeleri için cihaz gerekiyor.
- **Bildirimler kapalı**, Expo ve Firebase anahtarları eklenince açılır. Gönderilemeyen bildirim yeniden gönderilmez, haber uygulama içinde yine görünür. Telefon çok yavaş kaydolurken kullanıcı çıkış yaparsa kayıt çıkıştan sonra da kalabilir.
- **Çevrimdışı çalışma yalnızca antrenman ekranında var.** Programlar, geçmiş ve sohbet bağlantı ister.
- **Form fotoğrafı depoda kalabilir**, form çevrimdışıyken bırakılırsa. Fotoğraf özel kalır ve hesapla birlikte silinir.
- **Türkiye dışında gece yarısına yakın girilen kilo**, formla gönderilenden farklı bir tarihe yazılabilir.
- **Danışana form yanıtı haberi gitmeyebilir**, yanıt kaydedilirken bağlantı tam o anda koparsa. Yanıt yine formda görünür. Gönderilmemiş bir yanıt, sekme kapatılırsa kaybolur.
- **Birden çok koç desteklenmiyor.** Program taslağı düzenlenip onaylanabilir, resmî olarak reddedilemez.

## Proje yapısı

```
apps/
  web/            Next.js uygulaması: src/app (sayfalar, API uçları), src/components, tests/
  mobile/         Expo uygulaması: app/ (ekranlar), components/, lib/ (kuyruk, bildirim, kurallar)
packages/
  api-client/     sorgular, yazmalar, yüklemeler; Supabase istemcisi dışarıdan verilir
  domain/         saf antrenman kuralları: 1RM, RPE, enerji, ağırlık önerisi
  types/          üretilmiş veritabanı tipleri ve Zod şemaları
  logger/         günlük çekirdeği ve gizlenen alanlar
  config/         ortak TypeScript ve ESLint ayarları
ai_backend/       FastAPI planlama servisi
supabase/         49 migration, edge fonksiyonu, demo veri, SQL testleri
scripts/          marka görselleri, ekran görüntüleri, katalog aktarımı, yedekleme
docs/             mimari, kararlar, işletim, güvenlik
```

## Belgeler

| Belge                                                            | İçerik                                          |
| ---------------------------------------------------------------- | ----------------------------------------------- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                     | Bileşenler, veri modeli, istek akışları         |
| [docs/adr/](docs/adr)                                            | Reddedilen seçenekleriyle 34 karar kaydı        |
| [docs/mobile/sync-protocol.md](docs/mobile/sync-protocol.md)     | Çevrimdışı kuyruk ve uçak modu denemesi         |
| [docs/ops/push-notifications.md](docs/ops/push-notifications.md) | Bildirimlerin çalışması ve açılması             |
| [docs/ops/hosted-backup.md](docs/ops/hosted-backup.md)           | Barındırılan projenin yedeği ve geri yüklenmesi |
| [docs/security/](docs/security)                                  | Denetim, tehdit modeli, sızma testi             |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                         | Hazır ama uygulanmamış dağıtım adımları         |
| [supabase/README.md](supabase/README.md)                         | Politikalar, fonksiyonlar, depolama kuralları   |
| [docs/PROGRESS.md](docs/PROGRESS.md)                             | Proje günlüğü                                   |

## Katkı

Issue ve pull request'ler açıktır. `main`'den bir dal aç, commit mesajını `feat(web): ...` biçiminde İngilizce yaz ve pull request'ten önce `pnpm run ci` çalıştır. Var olan migration'lar değiştirilmez, yenisi eklenir.

## Lisans

[MIT](LICENSE.txt)
