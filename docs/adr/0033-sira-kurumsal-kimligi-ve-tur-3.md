# 0033 — "Sıra" kurumsal kimliği ve tur 3 kapsamı

- **Durum:** Kabul edildi
- **Tarih:** 2026-12-28
- **Karar verenler:** Proje sahibi
- **Yerine geçtiği:** [0031](0031-kor-ve-kemik-kurumsal-kimlik.md) (tamamı),
  [0017](0017-imza-oge-halka.md) (halka kuralları)
- **Üstüne açıldığı:** [0029](0029-kapsam-dondurma-v1.md) (v1 kapsam dondurması)

## Bağlam

Koçun günü bir iş listesidir: bekleyen form, onay, mesaj ve sessiz kalan danışan. Mevcut arayüz
bunu sekmelere ve kartlara dağıtıyor. Kor & Kemik kimliği de tek dolu öğeye ve halkaya dayandığı
için liste odaklı bir ekrana uymuyor: seçili satır, menü şeridi ve ana düğme aynı anda dolu
durmak zorunda.

Proje sahibi üç yön arasından "Sıra"yı seçti. En çok bekleyen iş en üstte durur, iş bitince
sıradaki açılır. Bu ADR yalnızca temeli kurar: renk, yazı, sembol, marka görselleri. Ekranlar ayrı
işlerde değişir.

## Karar

### Renk

Tek marka rengi mavidir, iki işi vardır. Dolu alan `brandSurface`, metin, ikon ve ince çizgi
`accent` kullanır. Mevcut token adları kalır, üç ad eklenir: `brandSurface` (marka zemini),
`brandContrast` (üstündeki yazı), `accentSoft` (açık vurgu). Tailwind karşılıkları `brand`,
`brand-fg` ve `accent-soft`.

| Token           | Açık      | Koyu      |
| --------------- | --------- | --------- |
| `bg`            | `#FCFCFA` | `#161615` |
| `surface`       | `#FFFFFF` | `#1F1F1D` |
| `surfaceSunken` | `#F0F0EB` | `#0F0F0E` |
| `surfaceRaised` | `#FFFFFF` | `#2A2A27` |
| `border`        | `#DCDCD4` | `#3A3A36` |
| `borderControl` | `#7A7A70` | `#85857C` |
| `textPrimary`   | `#171714` | `#F1F1EC` |
| `textSecondary` | `#595954` | `#B1B1A9` |
| `accent`        | `#2438D8` | `#9DB2FF` |
| `brandSurface`  | `#2438D8` | `#425AEB` |
| `brandContrast` | `#FFFFFF` | `#FFFFFF` |
| `accentSoft`    | `#DDE1FB` | `#262C4E` |
| `success`       | `#1B7340` | `#66CC8E` |
| `warning`       | `#855600` | `#E6B24A` |
| `danger`        | `#BE1D2C` | `#FF8F96` |
| `info`          | `#0A6580` | `#66C8E0` |

`focusRing` her temada `accent` ile aynıdır.

**Koyu temada tek mavi.** Taslakta seçili satır koyu mavi (`#2C3FD0`), ana düğme açık maviydi
(`#9DB2FF`) ve yan yana iki ayrı marka gibi duruyordu. Artık bütün dolu öğeler `#425AEB`
kullanır, açık mavi yalnızca yazı, ikon ve ince çizgidedir. `#2C3FD0` seçilmedi çünkü kart
üstünde kontrastı 2,15:1'de kalıyor; `#425AEB` 3,06:1 verir ve beyaz etiketi 5,39:1 taşır.

**Nötrler sıcak kalır.** Taslaktaki metin rengi `#17171A` maviye kayıyordu; sıcak nötr kuralını
koruyan `#171714` alındı.

### Yazı

Her yerde tek aile: Atkinson Hyperlegible Next (SIL Open Font License 1.1). 0 ile O, 1 ile l
ayrı çizilir; antrenman verisi için bu fark önemlidir. `İ ı Ş ş Ğ ğ Ç ç Ö ö Ü ü` webde derlenen
dosyalarda, mobilde paketteki dosyalarda doğrulandı. Ailenin varsayılan rakamları orantılıdır
("1" 407, "0" 648 birim), bu yüzden veri rolü (`font-mono`, `mono*`), tablolar ve sayı alanları
tablo rakamı kullanır.

### Sembol

Tek kesintisiz çizgi: iki ucu içe kıvrılan bir S. Adın karşılığı budur, sarmal. Yay içeri girdikçe
daralır (5,16, 4,2 ve 3,32 birim). 32 birimlik karede çizgi 4 birimdir, 16 pikselde tam 2 piksele
oturur; bu yüzden ayrı küçük sürüm yoktur. Taslaktaki köşeli S sert bulundu, "köşeleri yuvarlama"
kuralı kalktı.

Elenen adaylar:

- **Yalnızca köşeleri yuvarlanmış S:** 16 pikselde net, ama sarmal gibi okunmuyor.
- **Klotoit eğrisi:** en saf sarmal, ama harf kayboluyor ve kalın yazının yanında ince kalıyor.
- **Tam oval kıvrım:** uçlar omurgaya değiyor, 16 pikselde boşluklar kapanıyor.

Sembol ve yazı tek renktir. Eğilmez, konturlanmaz, mavi zemine siyah konmaz.

### Biçim

İçerik taşıyan her yüzeyin köşesi 6 pikseldir (rozet 4, hap ve halka tam yuvarlak). Gölge yoktur;
yüzeyler renkle ve tek piksellik çizgiyle ayrılır.

### Halka

Halka artık imza öğe değildir. İlerleme düz çizgiyle gösterilir. `LoopRing` ve `ProgressRing`
ekranları yenilenene kadar yerinde kalır ve yeni renkleri alır; yeni kullanım yeri eklenmez.
ADR-0017'nin doğruluk kuralı çizgi için de geçerlidir: dolgu her zaman gerçek veriden gelir,
animasyondan değil.

### Dil

Slogan "Sıradaki hazır.", ikinci satır "Koçluğun işi tek listede." Metin kısa, net ve iş odaklıdır.

### Tur 3 kapsamı

ADR-0029 v1'i dondurmuştu. Tur 3 onun üstüne açılır ve şunları kapsar:

- Bu kimlik, koçun sıra ekranı ve danışan ekranlarının yeni düzeni (web ve mobil)
- Periyodizasyon düzenleyicisi ve egzersiz video alanı
- Mobilde form check gönderimi
- Koçun onayladığı, kural tabanlı ilerleme önerisi
- Bildirimler (mobil push)
- Platform yükseltmeleri ve README'nin yenilenmesi

Kapsam dışı: büyük dil modeli özellikleri, ad değişikliği, sunucuya kurulum. ADR-0029'un diğer
"yapılmayanlar" listesi geçerlidir.

## Kontrast

Değerler WCAG 2.1 formülüyle token'lardan ölçüldü ve `design-tokens.test.ts` içinde teste
bağlıdır. ADR-0031 döneminin iddiaları yeni karşılıklarıyla:

| İddia                                  | Önce        | Şimdi       | Alt sınır |
| -------------------------------------- | ----------- | ----------- | --------- |
| Metin / zemin, açık                    | 16,33:1     | 17,49:1     | 7:1       |
| Metin / zemin, koyu                    | 16,46:1     | 15,98:1     | 7:1       |
| İkinci metin / zemin, açık             | 6,42:1      | 6,86:1      | 4,5:1     |
| İkinci metin / girintili yüzey, açık   | 5,82:1      | 6,16:1      | 4,5:1     |
| İkinci metin / girintili yüzey, koyu   | 7,54:1      | 8,89:1      | 4,5:1     |
| Vurgu ve odak halkası / zemin, açık    | 5,13:1      | 7,77:1      | 4,5:1     |
| Vurgu / girintili yüzey, açık          | 4,66:1      | 6,98:1      | 4,5:1     |
| Vurgu ve odak halkası / zemin, koyu    | 8,08:1      | 8,83:1      | 4,5:1     |
| Dolu düğmenin etiketi, açık            | 5,74:1      | 7,98:1      | 4,5:1     |
| Dolu düğmenin etiketi, koyu            | 8,08:1      | 5,39:1      | 4,5:1     |
| Beyaz / olumlu dolgu, açık             | 5,68:1      | 5,88:1      | 4,5:1     |
| Beyaz / tehlike dolgusu, açık          | 6,78:1      | 6,17:1      | 4,5:1     |
| Kontrol sınırı, en düşük (açık / koyu) | 3,49 / 3,34 | 3,79 / 3,87 | 3:1       |

Yeni iddialar: dolu marka öğesi koyu temada zeminde 3,36:1, kartta 3,06:1; `accentSoft` üstünde
bütün metin renkleri en az 4,54:1. Yükselen koyu yüzeyde (`surfaceRaised`) dolu öğe 2,67:1'de
kalır; orada öğeyi tanıtan şey 5,39:1'lik etiketidir, bu yüzden etiketsiz dolu düğme o yüzeye
konmaz.

## Sonuçlar

- Üç yazı ailesi yerine bir aile iner: webde iki dosya, toplam 53 KB.
- Bileşenler token adlarıyla yazıldığı için ekranlar değişmeden yeni kimliği aldı. Dolu düğmeler
  `bg-accent` yerine `bg-brand` kullanır; ratchet eski çifti 0'da kilitler.
- Marka görselleri `scripts/brand/` altındaki SVG kaynaklarından `scripts/render-brand-assets.mjs`
  ile üretilir. Testler sembol çiziminin her kopyada aynı kaldığını denetler.
- **Bedel:** mavi, birçok yazılım panelinin rengidir. Ayrım renkten değil sembolden, sıcak
  nötrlerden ve sıra düzeninden gelir.
- **Bedel:** halkanın kalkmasıyla ADR-0030'daki halka çizim hareketi, ekranlar yenilendiğinde
  karşılığını yitirecek; o ADR o işte güncellenir.
