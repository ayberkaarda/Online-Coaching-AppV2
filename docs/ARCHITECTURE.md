# Mimari

Bu belge Sarmal'ın bileşenlerini, veri modelini, yetkilendirmeyi, istemci veri katmanını ve planlama
servisine giden yolu anlatır. Genel bakış ve kurulum için [`../README.tr.md`](../README.tr.md),
kararların gerekçesi için [`adr/`](adr/README.md).

## 1. Sistem bağlamı

```mermaid
graph TD
  Coach["Koç"]
  Client["Danışan"]
  Web["Web: Next.js"]
  Mobile["Mobil: Expo"]
  Routes["Next.js API uçları"]
  Plan["Planlama servisi: FastAPI"]
  DB[("PostgreSQL + RLS")]
  Auth["Supabase Auth, TOTP"]
  Storage["Supabase Storage, özel alanlar"]
  Realtime["Supabase Realtime"]
  Push["push-dispatch edge fonksiyonu"]
  Expo["Expo bildirim servisi"]

  Coach --> Web & Mobile
  Client --> Web & Mobile
  Web & Mobile -->|"kullanıcı oturumu"| DB
  Web & Mobile --> Auth
  Web & Mobile -->|"imzalı adres"| Storage
  Web & Mobile --> Realtime
  Web --> Routes
  Routes -->|"servis rolü"| DB
  Routes -->|"X-API-Key, X-Request-ID"| Plan
  DB -->|"alıcı ve olay türü"| Push --> Expo
```

- Tarayıcı ve telefon Supabase'e **doğrudan**, kullanıcının oturumuyla bağlanır. Arada uygulama
  sunucusu yoktur; bu yüzden yetki kontrolü veritabanındadır.
- Next.js sunucusu yalnızca gizli anahtar gereken işlerde devreye girer.
- Planlama servisine tarayıcıdan ulaşılamaz.

## 2. Depo düzeni

| Klasör                | Sorumluluk                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `apps/web`            | Koç ve danışan web ekranları, API uçları, PWA                                                |
| `apps/mobile`         | Koç ve danışan mobil ekranları, SQLite kuyruğu, bildirim kaydı                               |
| `packages/api-client` | Bütün Supabase sorguları ve yazmaları. İstemciyi uygulamadan alır (ADR-0024)                 |
| `packages/domain`     | Girdi çıktı yapmayan antrenman kuralları: 1RM, RPE, enerji, ağırlık önerisi                  |
| `packages/types`      | Şemadan üretilen tipler ve Zod şemaları                                                      |
| `packages/logger`     | Günlük çekirdeği ve gizlenen alanlar                                                         |
| `ai_backend`          | Kural tabanlı antrenman, beslenme ve öneri uçları. Klasör adı eskiden kalmadır, model yoktur |
| `supabase`            | Migration'lar, edge fonksiyonu, demo veri, SQL testleri                                      |

## 3. Veri modeli

`public` şemasında 25 tablo vardır. Danışana ait satırlar `client_id` ile `profiles` tablosuna bağlıdır.

```mermaid
erDiagram
  PROFILES ||--o{ WORKOUT_PLANS : "client_id"
  WORKOUT_PLANS ||--o{ WORKOUT_PLAN_EXERCISES : "plan_id"
  WORKOUT_PLANS ||--o{ MESOCYCLES : "plan_id"
  PROFILES ||--o{ WORKOUT_SESSIONS : "client_id"
  WORKOUT_SESSIONS ||--o{ WORKOUT_LOGS : "session_id"
  WORKOUT_PLAN_EXERCISES |o--o{ WORKOUT_LOGS : "plan_exercise_id"
  PROFILES ||--o{ PROGRESSION_DECISIONS : "client_id, decided_by"
  PROFILES ||--o{ NUTRITION_PLANS : "client_id"
  NUTRITION_PLANS ||--o{ NUTRITION_PLAN_MEALS : "plan_id"
  PROFILES ||--o{ NUTRITION_LOGS : "client_id"
  PROFILES ||--o{ PROGRAM_APPROVALS : "client_id, reviewed_by"
  PROFILES ||--o{ FORM_CHECKS : "client_id, reviewed_by"
  PROFILES ||--o{ PROGRESS_ENTRIES : "client_id"
  PROFILES ||--o{ PROGRESS_PHOTOS : "client_id"
  PROFILES ||--o{ DAILY_LOGS : "client_id"
  PROFILES ||--o{ MESSAGES : "sender_id, receiver_id, client_id"
  PROFILES ||--o{ NOTIFICATIONS : "client_id"
  PROFILES ||--o{ DEVICE_PUSH_TOKENS : "user_id"
  PROFILES ||--o{ ACTIVITY_SESSIONS : "user_id"
  ACTIVITY_SESSIONS ||--o{ ACTIVITY_EVENTS : "session_id"
  PROFILES ||--o{ COACH_ACTIONS : "actor_id, target_id"
```

Diyagramın dışında kalanlar: `exercises` ve `food_database` salt okunur kataloglardır;
`account_deletions` kimlik içermeyen silme kaydı, `message_attachment_verifications` sohbet eklerinin
doğrulama damgasıdır.

- **Planlar sürümlüdür.** Kaydetmek yeni bir sürüm açar, eski sürüm değiştirilemez. Video, hedef
  ağırlık, RPE ve %1RM yeni sürümde eşleşen satıra taşınır (ADR-0034).
- **Eski kolonlar.** `profiles.workout_plan` ve `profiles.nutrition_plan`, tablolara geçilmeden
  önceki metin biçiminden kalmıştır.
- **Kolonlar dosya adresi değil yol saklar.** Örnek: `poses/<uid>-<uuid>.jpg`.

Politika tablosu ve depolama kuralları için [`../supabase/README.md`](../supabase/README.md).

## 4. Kimlik ve yetki

1. Supabase Auth oturum belirtecini üretir. Web bunu çerezde (ADR-0022), mobil güvenli depoda tutar.
2. Her sorgu bu belirteçle gelir; politikalar `auth.uid()` ile satır sahibini karşılaştırır.
3. 20 tabloda iki ek kapı vardır. İkisi de `RESTRICTIVE` olduğu için başka bir politika onları aşamaz:
   - `mfa_aal2_gate`: koç oturumu ikinci adımı geçmemişse satır dönmez (ADR-0026).
   - `account_active_gate`: pasifleştirilen danışan antrenman, beslenme ve ilerleme verisine erişemez.

`is_coach()` ve `profile_role()` `SECURITY DEFINER`'dır. `profiles` politikası rolü öğrenmek için yine
`profiles` tablosunu okur; çağıranın yetkisiyle çalışsalardı politika kendini sonsuza dek çağırırdı.
Danışan profilini güncelleyebilir ama rolünü değiştiremez.

Servis rolü satır güvenliğini atlar. Anahtarı yalnızca sunucu kodu okur; kullanan uçlar hesap silme, ek
doğrulama, etkinlik kaydı ve rızası, danışan daveti, pasifleştirme ve şifre yenileme bağlantısıdır. Bu
uçlar çağıranın kim olduğunu kendileri de doğrular.

## 5. Dosyalar

Bütün depolama alanları özeldir. Okumak için istemci bir saat geçerli imzalı adres ister; Supabase
adresi üretmeden önce yetkiyi denetler. Önbellek, adresi süresi dolmadan yeniler. Dosya yoksa ya da
yetki yoksa ekran yer tutucu gösterir, sorgu hata vermez.

## 6. İstemci veri katmanı

- **Anahtarlar** `packages/api-client/src/query/keys.ts` içindeki fabrikadan gelir, elle yazılmaz.
- **Hatalar** `ApiError` türündedir (ADR-0008). İstemci hataları yeniden denenmez, yazmalar da
  kendiliğinden yinelenmez.
- **Anlık güncelleme** `messages` ve `notifications` tablolarında açıktır. Gelen olay ilgili sorguyu
  yeniletir; ekran veriyi yalnızca sorgu önbelleğinden okur.
- **Mobil antrenman** bu katmanın dışında, SQLite kuyruğundan yazar
  ([senkron protokolü](mobile/sync-protocol.md)).

## 7. Planlama servisine giden yol

`/api/ai/{workout,nutrition,recommendations}` uçları isteği FastAPI'ye taşır. Bu yolun nedenleri:

- **Anahtar** tarayıcıya çıkmaz, yalnızca sunucular arasında gönderilir.
- **Sınır** iki yerdedir: Next.js ve FastAPI. Kişi başına günlük kota da buradadır.
- **İz** tek kimlikle sürülür: `X-Request-ID` iki servisin günlüğünde de aynıdır.

| Durum                              | HTTP | `code`                   |
| ---------------------------------- | ---- | ------------------------ |
| Gövde JSON değil                   | 400  | `INVALID_JSON`           |
| Gövde şemaya uymuyor               | 422  | `VALIDATION_ERROR`       |
| Servise ulaşılamadı                | 503  | `AI_BACKEND_UNAVAILABLE` |
| Servis hata ya da bozuk JSON döndü | 502  | `AI_BACKEND_ERROR`       |

Servisin hata metni kullanıcıya iletilmez, yalnızca sunucu günlüğüne yazılır.

## 8. Koç iş sırası ve bildirim

`coach_queue()` bekleyen formu, program onayını, okunmamış mesajı ve sessiz danışanı tek sorguda
birleştirir. Çağıranın yetkisiyle çalıştığı için ikinci adım kapısı burada da geçerlidir.

`messages` ya da `notifications` tablosuna satır eklenince tetikleyici edge fonksiyonuna yalnızca alıcıyı
ve olay türünü bildirir. Anahtarlar girilmeden hiçbir istek çıkmaz
([kurulum](ops/push-notifications.md)).

## 9. Kararlar

Geri dönüşü pahalı kararlar [`adr/`](adr/README.md) altında ayrı dosyalardadır. Yeni karar bu belgeye
değil oraya yazılır.
