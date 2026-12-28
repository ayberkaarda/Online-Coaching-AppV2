# Push bildirimleri

Mobil uygulamaya yeni mesaj ve bildirim haberi gönderir. Anahtarlar tanımlanana kadar **kapalıdır**; uygulamanın kalanı bundan etkilenmez.

## Akış

1. Mobil uygulama izin alır ve cihaz adresini `register_push_token()` ile kaydeder.
2. `messages` veya `notifications` tablosuna satır eklenince `dispatch_push()` tetikleyicisi `push-dispatch` fonksiyonunu çağırır.
3. Fonksiyon alıcının cihazlarını okur, Expo'ya gönderir ve kaldırılmış uygulamaların adreslerini siler.

Push sağlayıcısına mesaj metni **gönderilmez**. Bildirimde yalnızca "Yeni bir mesajın var." yazar. Veri alanında açılacak ekran ve alıcının kullanıcı kimliği bulunur; uygulama, telefonda başka biri oturum açtıysa bildirime dokunmayı yok sayar.

## Açmak için

1. Expo hesabında proje oluştur, proje kimliğini `apps/mobile` ortamında `EXPO_PUBLIC_EAS_PROJECT_ID` olarak tanımla.
2. Android için Firebase projesindeki FCM V1 servis hesabı anahtarını, iOS için APNs anahtarını Expo hesabına yükle.
3. Uzun ve rastgele bir gizli değer üret, sonra fonksiyonu yayınla:

   ```bash
   supabase secrets set PUSH_DISPATCH_SECRET=<gizli-değer>
   supabase functions deploy push-dispatch
   ```

   Expo hesabında "enhanced security" açıksa `EXPO_ACCESS_TOKEN` değerini de tanımla.

4. Aynı gizli değeri ve fonksiyon adresini veritabanı kasasına yaz:

   ```sql
   select vault.create_secret('https://<proje-ref>.supabase.co/functions/v1/push-dispatch', 'push_dispatch_url');
   select vault.create_secret('<gizli-değer>', 'push_dispatch_secret');
   ```

## Kapatmak için

```sql
delete from vault.secrets where name in ('push_dispatch_url', 'push_dispatch_secret');
```
