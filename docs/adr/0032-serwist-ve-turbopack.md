# 0032 — `next-pwa` yerine Serwist, webpack yerine Turbopack

- **Durum:** Kabul edildi
- **Tarih:** 2026-12-28
- **Karar verenler:** Proje sahibi
- **Yerine geçtiği:** [0006](0006-next-pwa-korunmasi.md), [0012](0012-pwa-webpack-build.md)

## Bağlam

`next-pwa` v5 bir webpack eklentisidir ve artık bakım görmüyor. Onu korumanın bedeli, build'in
`--webpack` ile sabitlenmesi ve `webpack`'in yalnızca `auto-install-peers` sayesinde kurulan
gizli bir bağımlılık olmasıydı. PWA gereksinimi değişmedi: danışan zayıf bağlantıda antrenman
kayıtlarını görebilmeli.

## Karar

- Service worker `@serwist/turbopack` ile üretilir. Kaynağı `apps/web/src/app/sw.ts`, servis
  edildiği adres `/serwist/sw.js`. `/sw.js` artık üretilmez.
- `dev` ve `build` Next.js'in varsayılan derleyicisi Turbopack'i kullanır.
- Çalışma zamanı önbelleği yalnızca `workout_logs` uç noktasını kapsar (`NetworkFirst`, 50 kayıt,
  7 gün). Profil, fotoğraf ve mesaj önbelleğe alınmaz: paylaşılan cihazda oturum kapandıktan sonra
  kalabilecek kişisel veridir. `offline-` öneki, çıkışta önbelleği silen `clearOfflineCaches()` ile
  sözleşmedir.
- Sayfalar önbelleğe alınmaz: her yanıt isteğe özel bir CSP nonce'u taşır (ADR-0022).
- `reloadOnOnline` kapalıdır: bağlantı geri geldiğinde sayfayı yenilemek yarım kalmış mesajı veya
  seti silerdi.

## Sonuçlar

- `webpack`, `next-pwa` ve onların derleme zamanı bağımlılıkları ağaçtan çıktı.
- `esbuild` doğrudan bağımlılık oldu (worker'ı o paketler).
- Eski `/sw.js` kaydı olan tarayıcılarda kapsam aynı (`/`) olduğu için yeni kayıt eskisinin yerine
  geçer.

## Aynı turda bilinçli olarak yükseltilmeyenler

| Paket      | Kalan sürüm | Neden                                                                   |
| ---------- | ----------- | ----------------------------------------------------------------------- |
| TypeScript | 6.0         | `typescript-eslint` ve `eslint-config-next` 6.1'den küçük sürüm istiyor |
| ESLint     | 9           | `eslint-plugin-react` 9.7'den yenisini desteklemiyor                    |
| jsdom      | 30.0        | Vitest 5.1, jsdom 31'de `Blob` içeriğini okuyamıyor                     |
| pnpm       | 10          | Çalışan kurulum ve Docker katmanları için ek kazanç yok                 |
