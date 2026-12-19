# Backend

Fastify 5 + PostgreSQL (`pg`). Node 22, ES modules, derleme adımı yok.

```sh
npm test    # node:test, veritabanı gerektirmez
npm start   # DATABASE_URL ve JWT_SECRET zorunlu, BACKEND_PORT isteğe bağlı (3000)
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
    auth.js              authenticate (onRequest hook), familyIdOf
    errors.js            AppError + badRequest/unauthorized/notFound/conflict, errorHandler
    schemas.js           ortak JSON Schema parçaları (email, password, name, date, ...)
    dates.js             'YYYY-MM-DD' tarih yardımcıları
    family-rules.js      yaş kuralları, implausibleDates
  modules/<özellik>/
    routes.js            HTTP: şema, auth, status kodu, header. İş kuralı yok.
    schemas.js           o modülün istek şemaları
    service.js           iş kuralları ve transaction sınırı. HTTP bilmez, AppError fırlatır.
    repository.js        yalnızca SQL. Satırı camelCase nesneye çevirir.
test/
  api.test.js            uçtan uca route testleri (app.inject + support/fake-db.js)
  *.test.js              birim testleri
```

Modüller: `auth` (kayıt, giriş, me), `catalog` (ilgi alanları, materyaller), `children` (çocuk profilleri, test tekrarı), `development` (gelişim testi ve etkinlik programı; `domain.js` saf mantık, `activities.js` içerik).

## Katman kuralları

- Bağımlılık yönü: `routes → service → repository`. Repository başka katmanı import etmez.
- Repository fonksiyonlarının ilk argümanı `q`: pool ya da transaction client. Böylece aynı fonksiyon transaction içinde de dışında da çalışır.
- Transaction gereken işlem service içinde `withTransaction` ile yapılır; içinde fırlatılan her hata rollback eder.
- Beklenen hatalar için `throw conflict('...')` vb. Hata işleyici bunu `{ error: message }` gövdesine çevirir. Doğrulama ve beklenmeyen hatalar Fastify'ın varsayılan biçiminde döner.
- Basit okuma (ör. `catalog`) için boş bir service yazma; route doğrudan repository'yi çağırır.
- `app.db` (pool) ve `app.today()` (İstanbul günü, testte `now` ile sabitlenir) tüm modüllerde kullanılabilir.

## Yeni özellik ekleme

1. Şema değişikliği gerekiyorsa `src/db/migrations/002_<aciklama>.sql` ekle.
2. `src/modules/<ozellik>/` altında `repository.js` (SQL), gerekirse `service.js` (kurallar), `schemas.js` ve `routes.js` yaz:

   ```js
   // src/modules/notes/routes.js
   import { authenticate, familyIdOf } from '../../shared/auth.js';
   import * as notes from './repository.js';

   export default async function notesRoutes(app) {
     app.addHook('onRequest', authenticate);
     app.get('/notes', async (req) => notes.listByFamily(app.db, familyIdOf(req.user)));
   }
   ```

3. `src/app.js` içindeki `MODULES` listesine ekle. Route'lar `/api` önekiyle açılır.
4. `test/api.test.js` içine route testi ekle; yeni SQL'i `test/support/fake-db.js` taklit etmeli.
5. `docs/database.md` dosyasını güncelle.
