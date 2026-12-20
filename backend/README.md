# Backend

Fastify 5 + PostgreSQL (`pg`). Node 22, ES modules, derleme adımı yok.

```sh
npm test    # node:test, veritabanı gerektirmez; PostgreSQL testleri TEST_DATABASE_URL yoksa atlanır
npm start   # DATABASE_URL ve JWT_SECRET zorunlu, BACKEND_PORT ve GEMINI_API_KEY isteğe bağlı
```

## Klasör yapısı

```
src/
  server.js              giriş noktası: config, pg Pool, migration, listen, graceful shutdown
  app.js                 buildApp(): Fastify kurulumu, modül listesi (MODULES)
  config.js              ortam değişkenlerini okur, eksikse açılışta hata verir
  db/
    migrate.js           migrations/*.sql dosyalarını sırayla, bir kez uygular
    transaction.js       withTransaction(db, async (tx) => ...)
    migrations/          001_initial_schema.sql, 002_..., (uygulanan dosya değişmez)
  shared/                birden fazla modülün kullandığı parçalar
    auth.js              çerez oturumu ve authenticate (onRequest hook)
    errors.js            AppError + badRequest/unauthorized/notFound/conflict, errorHandler
    schemas.js           ortak JSON Schema parçaları (email, password, name, date, ...)
    dates.js             'YYYY-MM-DD' tarih yardımcıları
    family-rules.js      yaş kuralları, implausibleDates
    gemini.js            generateText(prompt): Gemini istemcisi
  modules/<özellik>/
    routes.js            HTTP: şema, auth, status kodu, header. İş kuralı yok.
    schemas.js           o modülün istek şemaları
    service.js           iş kuralları ve transaction sınırı. HTTP bilmez, AppError fırlatır.
    repository.js        yalnızca SQL. Satırı camelCase nesneye çevirir.
test/
  api.test.js            uçtan uca route testleri (app.inject + support/fake-db.js)
  plans.pg.test.js       haftalık plan route testleri, gerçek PostgreSQL üzerinde
  *.test.js              birim testleri
```

Modüller: `auth` (kayıt, giriş, oturum doğrulama, çıkış), `catalog` (ilgi alanları, materyaller), `children` (çocuk profilleri, test tekrarı), `development` (gelişim testi ve hedef önerileri), `plans` (haftalık gelişim planı, etkinlik seçimi, geri bildirim), `profile` (ebeveyn ve çocuk bilgilerini düzenleme).

## Oturum (`auth`)

- `GET /api/consent` aydınlatma metnini, kullanım koşullarını, açık rıza metnini ve üçünün ortak `version` değerini döndürür.
- `POST /api/register` gövdesinde `consent: true`, `termsAccepted: true` ve güncel `consentVersion` zorunludur. Başarıda `{ email }` döner ve 24 saatlik `biltag_session` çerezi ayarlanır. Eski sürüm gönderilirse `412` döner.
- `POST /api/login` gövdesi `{ email, password }` biçimindedir. Başarıda `{ email }` döner ve oturum çerezi ayarlanır. Onayı eksik ikinci ebeveyne `{ email, consentRequired: true }` döner.
- `GET /api/me` geçerli oturum için `{ email, familyId }` döndürür. Onayı eksik ikinci ebeveyne `{ email, consentRequired: true }` döner ve aile verisi uçları `403` verir. Oturum yoksa, süresi dolduysa veya kullanıcı silindiyse `401` döner.
- `POST /api/consent` ikinci ebeveynin oturumunda aynı üç onay alanını alır ve `204` döner. Tekrar gönderim ilk onay kaydını değiştirmez.
- `POST /api/logout` geçerli oturumu PostgreSQL'den siler, çerezin süresini bitirir ve `204` döndürür. Oturum süresi geçmişse de çerezi temizler.
- `POST /api/account/invitation/accept` gövdesinde `{ token, password }` alır. Davet doğrulanınca ikinci ebeveynin şifresini kaydeder ve `204` döndürür. Ebeveyn girişten sonra kendi onayını verir.
- `POST /api/account/invitation/resend` aile sahibinin oturumunda bekleyen daveti yeniden gönderir ve `204` döndürür.
- `PATCH /api/account/invitation` aile sahibinin oturumunda bekleyen davetin adresini `{ email }` ile düzeltir ve yeni adrese davet gönderir. Önceki bağlantı geçersiz olur. Yanıt güncel `{ email }` alanını içerir.
- `POST /api/account/password/forgot` gövdesinde `{ email }` alır ve hesap durumundan bağımsız olarak `202` döndürür. Bekleyen ikinci ebeveyne davet, etkin hesaba sıfırlama bağlantısı gönderir.
- `POST /api/account/password/reset` gövdesinde `{ token, password }` alır. `POST /api/account/password/change` geçerli oturumda `{ currentPassword, password }` alır. Başarıda ikisi de `204` döndürür ve ilgili hesabın tüm oturumlarını sonlandırır.
- Yazma istekleri aynı origin üzerinden `X-Biltag-Request: 1` başlığıyla gönderilir. Bu başlık, CORS erişimi verilmeyen origin'lerden gelen tarayıcı isteklerine karşı `SameSite=Strict` çerezini tamamlar.

PostgreSQL'de tutulan oturum kaydı, çıkışın tüm backend örneklerinde geçerli olmasını sağlar. JWT oturum kimliğini taşır. Güncel kullanıcı ve aile bilgisi her korumalı istekte veritabanından okunur. Çerez `HttpOnly` ve `Path=/api` niteliklerini taşır. `NODE_ENV=production` çerezi `Secure` yapar. Diğer HTTPS kurulumlarında `SESSION_COOKIE_SECURE=true` ayarlayın. HTTP üzerinden yerel geliştirme varsayılan olarak desteklenir.

Üretimde `CONSENT_CONTROLLER_NAME`, `CONSENT_CONTROLLER_CONTACT` ve `CONSENT_DOCUMENT_VERSION` zorunludur. Yayından önce `src/modules/auth/consent.js` içindeki taslak metinleri gerçek veri işleme ve aktarım koşullarına göre gözden geçirin. Metinler veya veri sorumlusu bilgileri değiştiğinde sürümü güncelleyin ve önceki sürümün metinlerini arşivleyin.

### Hesap e-postaları

`SMTP_HOST`, `SMTP_FROM` ve `APP_ORIGIN` üretimde zorunludur. Backend bu ayarları migration'dan önce kontrol eder. `APP_ORIGIN` kullanıcıların uygulamayı açtığı adres olmalıdır ve üretimde HTTPS gerektirir. `SMTP_PORT` varsayılan olarak 587'dir. 465'te doğrudan TLS, diğer portlarda STARTTLS kullanılır. Sağlayıcı kimlik doğrulaması istiyorsa `SMTP_USER` ile `SMTP_PASSWORD` değerlerini birlikte doldurun. [Nodemailer SMTP ayarları](https://nodemailer.com/smtp)

Yerel geliştirmede SMTP isteğe bağlıdır. İlk gönderim başarısızsa aile sahibi kaydını tamamlar ve ikinci ebeveyn doğrulama bekler. E-posta gönderimi düzeldiğinde aile sahibi profilden daveti yeniden gönderebilir.

Önceden eklenen ikinci ebeveynler de yeni bağlantıyla e-postalarını doğrular, kendi şifrelerini belirler ve yeniden onay verir. Hesap sahibi daveti profilden gönderebilir. İkinci ebeveyn giriş ekranındaki **Şifremi unuttum** seçeneğiyle de bağlantı isteyebilir. Doğrulamadan önce ikinci ebeveynin eski oturumu ve şifresi erişim sağlamaz.

Davet bağlantısı 24 saat, sıfırlama bağlantısı 30 dakika geçerlidir. Her bağlantı tek kullanımlıktır. Yeni bağlantı bir öncekinin yerini alır. Aynı hesap ve işlem için bir dakikada en fazla bir bağlantı gönderilir. [OWASP şifre sıfırlama rehberi](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

## Profil (`profile`)

Profil istekleri oturum belirteci gerektirir. Aile üyeliği veritabanından alınır ve yanıtlar önbelleğe alınmaz.

- `GET /api/profile` giriş yapan ebeveyni, ailedeki diğer ebeveyni (`partner`: `email`, `firstName`, `lastName`, `role`, `invitationPending` ya da `null`) ve ailenin çocuklarını düzenleme alanlarıyla birlikte döndürür.
- `POST /api/profile/partner` tek ebeveynle kayıt olmuş aileye kayıttaki `partner` alanlarıyla (`email`, `firstName`, `lastName`, `birthDate`, `interests`) ikinci ebeveyni davet eder ve `201` ile `partner` bilgisini döndürür. Rolü giriş yapan ebeveynin karşıtıdır. Ailede zaten iki ebeveyn varsa veya e-posta kayıtlıysa `409` döner.
- `PATCH /api/profile` giriş yapan ebeveynin `firstName`, `lastName`, `birthDate`, `role` ve `interests` alanlarını günceller ve ebeveyn bilgilerini döndürür.
- `PATCH /api/profile/children/:id` aileye ait çocuğun `name`, `gender`, `birthDate`, `school`, `disability` ve `interests` alanlarını günceller ve `GET /api/children` ile aynı biçimde bir çocuk özeti döndürür. Aile dışındaki çocuklar için `404` döner.

İstek gövdesine yalnızca değişecek alanlar gönderilir. `interests` gönderildiğinde seçili kimliklerin tamamını içerir. Boş dizi seçimleri temizler. Okul ve engel durumu `null` ile kaldırılabilir.

## Katman kuralları

- Bağımlılık yönü: `routes → service → repository`. Repository başka katmanı import etmez.
- Repository fonksiyonlarının ilk argümanı `q`: pool ya da transaction client. Böylece aynı fonksiyon transaction içinde de dışında da çalışır.
- Transaction gereken işlem service içinde `withTransaction` ile yapılır; içinde fırlatılan her hata rollback eder.
- Beklenen hatalar için `throw conflict('...')` vb. Hata işleyici bunu `{ error: message }` gövdesine çevirir. Doğrulama ve beklenmeyen hatalar Fastify'ın varsayılan biçiminde döner.
- Basit okuma (ör. `catalog`) için boş bir service yazma; route doğrudan repository'yi çağırır.
- `app.db` (pool), `app.today()` (İstanbul günü, testte `now` ile sabitlenir) ve `app.gemini` (`generateText`, testte `gemini` ile değiştirilir) tüm modüllerde kullanılabilir. Testler gerçek Gemini çağrısı yapmaz.

## Yeni özellik ekleme

1. Şema değişikliği gerekiyorsa `src/db/migrations/002_<aciklama>.sql` ekle.
2. `src/modules/<ozellik>/` altında `repository.js` (SQL), gerekirse `service.js` (kurallar), `schemas.js` ve `routes.js` yaz:

   ```js
   // src/modules/notes/routes.js
   import { authenticate } from '../../shared/auth.js';
   import * as notes from './repository.js';

   export default async function notesRoutes(app) {
     app.addHook('onRequest', authenticate);
     app.get('/notes', async (req) => notes.listByFamily(app.db, req.user.familyId));
   }
   ```

3. `src/app.js` içindeki `MODULES` listesine ekle. Route'lar `/api` önekiyle açılır.
4. `test/api.test.js` içine route testi ekle; yeni SQL'i `test/support/fake-db.js` taklit etmeli.
5. `docs/database.md` dosyasını güncelle.

## Haftalık plan (`plans`)

- `planner.js` saf kurallardır: Gemini prompt'u, plan doğrulaması (`planProblem`) ve yapay zekasız yedek plan (`fallbackPlan`). `draftPlan` Gemini yanıtını 10 saniye bekler ve doğrular. Hata, zaman aşımı veya geçersiz yanıtta uyarı loglar ve yedek planı döner.
- Gemini'ye yalnızca yaş, uygun etkinliği olan alanlar, bu alanlardaki seçili hedefler ve son 14 günün geri bildirimleri gider. Ad, doğum tarihi ve engel durumu gönderilmez.
- Etkinlik uygunluğu (yaş, evdeki malzemeler, engel durumu) `repository.js` içindeki `SUITABLE` SQL parçasındadır. Plan alanları da etkinlik seçimi de bu parçayı kullanır.
- Bu modülün SQL'i `fake-db.js` ile taklit edilmez. Kurallar gerçek veritabanında `test/plans.pg.test.js` ile doğrulanır. Test her çalıştırmada kendi şemasını açar ve sonra siler:

  ```sh
  docker run -d --rm --name plans-test -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:17-alpine
  TEST_DATABASE_URL=postgres://postgres:test@localhost:55432/postgres npm test
  ```
