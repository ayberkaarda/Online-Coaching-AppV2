# 0034 — Koç iş sırası, ağırlık önerisi ve push bildirimi

- **Durum:** Kabul edildi
- **Tarih:** 2026-12-28
- **Karar verenler:** Proje sahibi
- **İlgili:** [0033](0033-sira-kurumsal-kimligi-ve-tur-3.md), [0026](0026-totp-mfa-ve-aal2-kapisi.md)

## Bağlam

"Sıra" tasarımı koçun önüne tek bir iş listesi koyuyor. Bunun için bekleyen işlerin tek yerden
okunması, plan bilgisinin kayıtta kaybolmaması ve danışana telefondan haber verilebilmesi gerekiyor.

## Karar

1. **İş sırası bir sorgudur, tablo değildir.** `coach_queue()` bekleyen formu, program onayını,
   okunmamış mesajı ve sessiz danışanı birleştirir. Ayrı bir "görev" tablosu eşitlenmek zorunda
   kalırdı. Fonksiyon `SECURITY INVOKER`'dır; RLS ve `aal2` kapısı çağırana uygulanır.
2. **Ağırlık önerisi kural tabanlıdır, kararı koç verir.** Kural `packages/domain` içinde saf bir
   fonksiyondur, dil modeli kullanılmaz. Öneri saklanmaz, yalnızca koçun kararı saklanır.
   - Yalnızca tamamlanmış antrenmanlar kanıt sayılır.
   - Aynı egzersizin farklı hedefli günleri ayrı değerlendirilir.
   - Plan bu arada değiştiyse karar reddedilir.
3. **Plan kaydı hedefleri korur.** `save_workout_plan()` planı metinden yeniden yazar. Video, hedef
   ağırlık, RPE ve %1RM eşleşen satıra taşınır; belirsiz eşleşmede hedef kopyalanmaz. Aynı danışanın
   kayıtları sıraya girer, arşivlenmiş sürüm değiştirilemez.
4. **Push metni içerik taşımaz.** Veritabanından yalnızca alıcı ve olay türü çıkar. Anahtarlar
   girilene kadar kapalıdır.
5. **Mobil koç kapsamı genişler.** [0028](0028-mobil-koc-acil-erisim.md) mobil koçu acil erişimle
   sınırlıyordu. Artık iş sırası, form yanıtı, program onayı ve ağırlık önerisi de mobilde
   yapılabilir. Program düzenleme webde kalır. `aal2` kapısı değişmedi.

## Sonuçlar

- Koç iş listesini ve öneriyi ek tablo bakımı olmadan alır.
- Öneri, egzersizin birden çok hedefi varsa plan satırına bağlı set ister. Yeni plan sürümünden
  sonra yeterli antrenman birikene kadar öneri çıkmayabilir.
- Push gönderimi yeniden denenmez. Hata kaydedilir, bildirim uygulama içinde yine görünür.
- `https` olmayan eski video bağlantısı plan yeniden kaydedilince silinir.

## Değerlendirilen seçenekler

- **Önerinin kendiliğinden uygulanması:** reddedildi, sorumluluk koçta kalmalı.
- **Dil modeliyle öneri:** reddedildi. Kural açıklanabilir, sınanabilir ve sağlık verisini dışarı
  çıkarmaz.
