# MinikAdım

Yığın: React + TypeScript (Vite) frontend, React Native (Expo) mobil uygulama, Fastify backend, PostgreSQL. Hepsi Docker Compose ile çalışır.

## Çalıştırma

```sh
cp .env.example .env   # değerleri değiştir, özellikle JWT_SECRET ve POSTGRES_PASSWORD
docker compose up --build
```

Frontend: http://localhost:5173 — Backend: http://localhost:3000

`POST /api/register` ve `POST /api/login` 24 saatlik `HttpOnly` oturum çerezi ayarlar ve `{ email }` döndürür. `GET /api/me` oturumu veritabanından doğrular. `POST /api/logout` oturumu iptal eder ve çerezi siler. HTTPS kurulumunda `SESSION_COOKIE_SECURE=true` kullanın. Önceki sürümden kalan oturumlar için yeniden giriş gerekir. İstek ayrıntıları [backend belgelerinde](backend/README.md) yer alır.

`GET /api/interests` kayıt ekranındaki seçilebilir ilgi alanlarını döndürür. Kayıt isteğinin gövdesi [veritabanı belgelerinde](docs/database.md) yer alır.

Giriş ve kayıt, her uç nokta için IP başına dakikada 5 istek kabul eder. Sonraki istekler `429` ve saniye cinsinden `Retry-After` başlığı döner. Compose, istemci IP bilgisini yalnızca Vite proxy'sinden kabul eder. Sayaçlar backend sürecinin belleğinde tutulur.

Haftalık gelişim planı (oturum gerektirir, ayrıntılar `docs/database.md`):

- `GET /api/children/:id/weekly-plan`: Güncel planı döner. Yoksa ya da 7 günün hepsi bitmişse `404`, plan oluşturmaz.
- `POST /api/children/:id/weekly-plan`: Güncel 7 günlük planı döner. Yoksa bugünden başlayan planı oluşturur. Önceki plan erken bitmişse sıradaki plan onun bittiği günün ertesinden başlar. İsteğe bağlı gövde `{ "checkIn": { "energy", "preference", "challenge" } }` ebeveynin ön test cevaplarını Gemini'ye iletir.
- `POST /api/children/:id/weekly-plan/days/:date/activity`: O günü açar. Etkinlik ilk açılışta seçilir ve güne sabitlenir.
- `PUT /api/children/:id/weekly-plan/days/:date/feedback`: `{ "feedback": "kolay" | "uygun" | "zor" }` alır.
- `POST /api/children/:id/weekly-plan/days/:date/plain-activity`: Çalışma kağıdı istemeyen ebeveyne aynı alandan kağıtsız bir etkinlik verir.
- `POST /api/children/:id/worksheets`: `{ "activityId", "difficulty" }` alır. Ailede `Yazıcı` materyali varsa yazdırılabilir etkinlik için noktaları birleştir ya da labirent kağıdı üretir. Kağıtlar yalnızca tarayıcıda saklanır ve Kaynaklar sayfasında listelenir.

Plan kararlarını Gemini verir; `GEMINI_API_KEY` boşsa ya da Gemini hata verirse plan yapay zekasız oluşturulur.

## Mobil uygulama

`mobile/` web uygulamasının React Native (Expo) sürümüdür ve aynı özellikleri içerir: giriş, kayıt sihirbazı, aile hesabı onayı, şifre sıfırlama ve davet, gelişim testi, haftalık plan ve etkinlik adımları, profil, malzemeler ve çalışma kağıtları. Kağıtlar cihazda saklanır ve sistemin yazdırma penceresinden basılır.

```sh
docker compose up --build   # backend ve web proxy'si açık olmalı
cd mobile && npm ci
npx expo start              # Expo Go ile QR kodu okut
```

Uygulama istekleri web frontend'in `/api` proxy'sine gönderir. Geliştirmede bu adres Metro'yu çalıştıran makinenin `:5173` portudur. Başka bir sunucu için `EXPO_PUBLIC_API_URL` kullanılır, örneğin `EXPO_PUBLIC_API_URL=https://ornek.com`. Oturum, web'deki `HttpOnly` çereziyle aynıdır ve cihazın çerez deposunda tutulur.

Doğrulama, profil seçenekleri, quiz akışı ve çalışma kağıdı mantığı `frontend/src` içinden paylaşılır. Etkinlik animasyonları web sahnelerinden üretilir. `frontend/src/scenes` değişince `cd mobile && npm run build:scenes` çalıştırılır (frontend bağımlılıkları kurulu olmalı). Kontroller: `npm run typecheck`, `npm run lint`, `npm test`.

> Aşağıdaki kurallar yığından bağımsızdır ve her katkıda geçerlidir.

## Branch ve commit kuralları

- Her iş ayrı bir branch'te yapılır: `feat/...`, `fix/...`, `docs/...`, `chore/...`, `test/...`.
- `main`'e doğrudan commit veya merge **yasaktır**. Değişiklikler yalnızca Pull Request ile girer.
- Her adım ayrı commit'lenir. Bir commit = bir mantıksal değişiklik.
- Commit mesajları [Conventional Commits](https://www.conventionalcommits.org/) biçimindedir: `feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `refactor: ...`, `chore: ...`.
- PR açmadan önce tüm testler ve lint yerelde geçmelidir.

## Geliştirme akışı

Her özellik ve düzeltme bu dört adımla, bu sırayla yapılır. Her adım kendi commit'idir.

1. **Minimum kod** — Özelliğin iskeletini en az kodla kur: imzalar, tipler, boş/sabit dönüşler. Amaç arayüzü netleştirmek. (`feat: add X skeleton`)
2. **Testlerin tamamı** — Beklenen davranışın tüm testlerini yaz: mutlu yol, sınır durumlar, hata durumları. Testler bu aşamada kırmızıdır. (`test: add X tests`)
3. **Tam kod** — Tüm testleri geçirecek gerçek implementasyonu yaz. Testleri koda uydurmak için değiştirme. (`feat: implement X`)
4. **Test gözden geçirme** — Testleri yeniden oku: eksik senaryo, gereksiz/tekrarlı test, implementasyona fazla bağlı test var mı? Düzelt, tüm testleri tekrar çalıştır. (`test: review X tests`)

## Temiz kod talimatları

Hızlı ama temiz kalmak için:

- **Önce sil, sonra ekle.** Gereksiz kod, yorum ve bağımlılık bırakma. Kullanılmayan kod hemen silinir.
- **İstenmeyeni yazma (YAGNI).** "İleride lazım olur" diye seçenek, soyutlama veya config ekleme.
- **Var olanı kullan.** Yeni yardımcı yazmadan önce kod tabanına, standart kütüphaneye ve kurulu bağımlılıklara bak.
- **Küçük fonksiyonlar.** Bir fonksiyon tek iş yapar; ekrana sığmıyorsa böl.
- **Anlamlı isimler.** İsim ne yaptığını söylesin; kısaltma uydurma (`cfg`, `tmp2` yok).
- **Erken dönüş.** İç içe `if` yerine guard clause kullan.
- **Sihirli değer yok.** Sabitleri isimlendir.
- **Yorum "neden"i anlatır,** "ne"yi kod anlatır.
- **Hata yutulmaz.** Hatalar ya ele alınır ya da yukarı iletilir; dış girdiler sınırda doğrulanır.
- **Sır commit'lenmez.** API anahtarı, şifre ve `.env` dosyaları repoya girmez.
- **Formatter ve linter zorunlu.** Stil tartışması yapılmaz, araç karar verir.
- **Küçük PR.** Bir PR tek konuya odaklanır ve kolay incelenebilir boyutta tutulur.
- **İzci kuralı.** Dokunduğun dosyayı bulduğundan biraz daha temiz bırak, ama konu dışı büyük refactor'ı ayrı PR'da yap.
