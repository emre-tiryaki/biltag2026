# Veritabanı

Uygulama **PostgreSQL 17** kullanır (`docker-compose.yml` içindeki `db` servisi, `postgres:17-alpine` imajı). Veriler `pgdata` adlı Docker volume'ünde kalıcı tutulur.

Backend veritabanına `pg` kütüphanesinin bağlantı havuzu (`pg.Pool`) ile, `DATABASE_URL` ortam değişkeni üzerinden bağlanır. Bağlantı bilgileri `.env` dosyasında tanımlıdır (örnek: `.env.example`).

## Şema diyagramı

```mermaid
erDiagram
    users ||--o{ auth_sessions : "oturumları"
    users ||--o{ account_links : "hesap bağlantıları"
    users ||--o{ user_interests : "seçer"
    interests ||--o{ user_interests : ""
    users ||--o{ children : "ebeveynidir"
    children ||--o{ child_interests : "seçer"
    interests ||--o{ child_interests : ""
    children ||--o{ weekly_plans : "planı"
    weekly_plans ||--|{ plan_days : "7 gün"
    activities |o--o{ plan_days : "sabitlenen etkinlik"
    activities ||--o{ activity_disabilities : "uygun olduğu engel"
    activities ||--o{ activity_disability_details : "engel detayına göre istisna"

    users {
        SERIAL id PK "Otomatik artan birincil anahtar"
        TEXT email UK "Benzersiz, küçük harfe çevrilmiş e-posta"
        TEXT password_hash "bcrypt ile hashlenmiş parola"
        TIMESTAMPTZ email_verified_at "E-posta doğrulama zamanı"
        TEXT first_name "Ad"
        TEXT last_name "Soyad"
        TEXT_ARRAY materials "Evde bulunan materyaller"
        SMALLINT daily_minutes "Tüm çocuklara günde ayrılabilecek toplam dakika"
        TIMESTAMPTZ consent_at "Açık rıza ve kullanım koşulları onay zamanı"
        TEXT consent_version "Onaylanan metinlerin sürümü"
        TIMESTAMPTZ created_at "Kayıt zamanı, varsayılan now()"
    }
    auth_sessions {
        UUID id PK "JWT oturum kimliği"
        INT user_id FK "Ebeveyn"
        TIMESTAMPTZ expires_at "Oturum bitişi"
    }
    account_links {
        INT user_id PK,FK "Ebeveyn"
        TEXT purpose PK "invite veya reset"
        TEXT digest UK "Bağlantı belirtecinin SHA-256 özeti"
        TIMESTAMPTZ issued_at "Üretim zamanı"
        TIMESTAMPTZ expires_at "Geçerlilik sonu"
    }
    interests {
        SERIAL id PK
        TEXT name UK "İlgi alanı adı"
        TEXT icon "Emoji ikon"
    }
    materials {
        SERIAL id PK
        TEXT name UK "Materyal adı"
        TEXT icon "Emoji ikon"
    }
    user_interests {
        INT user_id PK,FK
        INT interest_id PK,FK
    }
    children {
        SERIAL id PK
        INT user_id FK "Ebeveyn"
        TEXT name "Çocuğun adı"
        TEXT gender "kiz / erkek"
        DATE birth_date "Doğum tarihi"
        TEXT school "anaokulu / ilkokul / NULL"
        TEXT disability "Engel durumu seçeneği, yoksa NULL"
        TEXT disability_detail "Engel detayı seçeneği, yoksa NULL"
        TEXT_ARRAY development_goals "Ebeveynin onayladığı gelişim hedefleri"
        BOOLEAN assessment_completed "Gelişim testi tamamlandı mı?"
    }
    child_interests {
        INT child_id PK,FK
        INT interest_id PK,FK
    }
    activities {
        SERIAL id PK
        TEXT title UK
        TEXT domain "Gelişim alanı"
        SMALLINT difficulty "1-3"
        SMALLINT min_age
        SMALLINT max_age
        TEXT instructions
        TEXT_ARRAY materials "Gereken materyal adları"
        TEXT_ARRAY interests "İlgili ilgi alanı adları"
        BOOLEAN printable "Çalışma kağıdı üretilebilir"
        TEXT worksheet_kind "nokta-birlestir, labirent ya da NULL"
    }
    activity_disabilities {
        INT activity_id PK,FK
        TEXT disability PK
        TEXT adaptation_note "Uyarlama notu, yoksa NULL"
    }
    activity_disability_details {
        INT activity_id PK,FK
        TEXT disability PK
        TEXT detail PK
        BOOLEAN suitable "Etkinliği ekler ya da çıkarır"
        TEXT adaptation_note "Engelin notu yerine gösterilen not, yoksa NULL"
    }
    weekly_plans {
        SERIAL id PK
        INT child_id FK
        DATE start_date "Planın ilk günü"
        TIMESTAMPTZ created_at
    }
    plan_days {
        INT plan_id PK,FK
        DATE date PK
        TEXT domain
        SMALLINT difficulty "1-3"
        TEXT reason "Ebeveyne gösterilen gerekçe"
        INT activity_id FK "İlk açılışta sabitlenir"
        TEXT feedback "kolay / uygun / zor"
    }
```

Kayıt bir test (adım adım soru) şeklinde yapılır. Bütün cevaplar tek `POST /api/register` isteğiyle gelir ve tek transaction içinde yazılır. Bir adım hata verirse hiçbir satır kalmaz.

Profil güncellemeleri mevcut `users`, `children`, `user_interests` ve `child_interests` tablolarını kullanır. Yaş farkı kurallarını eşzamanlı düzenlemelerde korumak için her güncelleme aile sahibinin satırını kilitler. Profil alanları ve ilgi alanları aynı transaction içinde kaydedilir.

## Tablolar

### `users`

**Amaç:** Uygulamaya kayıt olan ebeveynleri, giriş bilgilerini ve kayıt testindeki kişisel cevaplarını saklar.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | Kullanıcının benzersiz kimliği. |
| `email` | `TEXT` | `UNIQUE`, `NOT NULL` | Kullanıcının e-posta adresi. Kayıt ve girişte küçük harfe çevrilir, bu yüzden büyük/küçük harf farkı aynı hesabı gösterir. En fazla 254 karakter (API doğrulaması). |
| `password_hash` | `TEXT` | Hesap sahibi için zorunlu | Parolanın bcrypt hash'i (cost 10). Davet bekleyen yeni ikinci ebeveynde `NULL`. Yeni parola en az 8 karakter ve en fazla 72 bayt olabilir. |
| `email_verified_at` | `TIMESTAMPTZ` | — | E-posta bağlantısıyla doğrulama zamanı. İkinci ebeveynin giriş yapması ve oturum kullanması için zorunlu. |
| `first_name` | `TEXT` | — | Ad. API'de zorunlu, 1–50 karakter, baştaki/sondaki boşluk silinir. Harfle başlamalı; yalnızca harf (Türkçe dahil), boşluk, `'`, `.` ve `-` içerebilir (rakam, emoji, `<` gibi karakterler `400`). Kolon, bu alan eklenmeden önce açılmış hesaplar için `NULL` olabilir. |
| `last_name` | `TEXT` | — | Soyad. `first_name` ile aynı kurallar. |
| `materials` | `TEXT[]` | `NOT NULL`, varsayılan `'{}'` | Evde bulunan materyaller (ör. `Oyun hamuru`, `Yapboz`). Seçenekler `materials` tablosundan gelir; burada adları saklanır. En fazla 30 öğe, her biri en fazla 50 karakter. Boş olabilir. |
| `daily_minutes` | `SMALLINT` | `CHECK (daily_minutes BETWEEN 0 AND 1440)` | Tüm çocuklara günde ayrılabilecek toplam dakika. Hesabı açan ebeveynin satırına yazılır. Eski hesaplarda ve ikinci ebeveynin satırında `NULL` kalır. |
| `consent_at`, `consent_version` | `TIMESTAMPTZ`, `TEXT` | Birlikte `NULL` veya birlikte dolu | Açık rıza ve kullanım koşulları onayının sunucu zamanı ve metin sürümü. Ana ebeveyn için kayıtta, ikinci ebeveyn için kendi oturumundan onay verdiğinde yazılır. Geçmiş hesaplara onay atanmaz. |
| `birth_date` | `DATE` | — | Ebeveynin doğum tarihi (`YYYY-MM-DD`). API'de zorunlu. Ebeveyn 18–100 yaş arasında olmalıdır. Bu alan eklenmeden önce açılmış hesaplar için `NULL` olabilir. |
| `role` | `TEXT` | `CHECK (role IN ('anne', 'baba'))` | Ebeveynin anne mi baba mı olduğu; cinsiyeti de bundan çıkar. API'de zorunlu. Aile hesabında ikinci ebeveyne otomatik olarak diğer rol verilir. Bu alan eklenmeden önce açılmış hesaplar için `NULL` olabilir. |
| `family_id` | `INT` | FK `users(id)` `ON DELETE CASCADE` | Aile hesabında ikinci ebeveynin satırında dolu olur ve hesabı açan ebeveyni gösterir. Çocuklar hesabı açanın `id`'sine bağlıdır; ikinci ebeveyn aynı çocukları `family_id` üzerinden görür. Hesabı açan ebeveyn ve tek hesaplarda `NULL`. İkinci ebeveynin `materials` alanı boş kalır; evdeki materyaller hesabı açanın satırındadır. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, varsayılan `now()` | Hesabın oluşturulduğu zaman (saat dilimi bilgisiyle). |

**İndeksler:**

- `users_pkey` — `id` üzerinde, birincil anahtar ile otomatik oluşur.
- `users_email_key` — `email` üzerinde, `UNIQUE` kısıtı ile otomatik oluşur. Girişteki `WHERE email = $1` sorgusu bu indeksi kullanır.

### `auth_sessions`

`009_auth_sessions.sql` migration'ı her oturum için JWT'deki `jti` değerine karşılık gelen bir UUID, `users(id)` referansı ve 24 saatlik bitiş zamanı saklar. Oturum açma sırasında süresi dolan kayıtlar temizlenir. Çıkış ve kullanıcı silme işlemleri ilgili oturum kayıtlarını kaldırır. PostgreSQL, kullanıcı silindiğinde `ON DELETE CASCADE` uygular.

### `account_links`

`014_account_links.sql` davet ve şifre sıfırlama bağlantıları için hesap ve işlem türü başına bir kayıt tutar. Posta bağlantısındaki rastgele belirtecin yalnızca SHA-256 özeti kaydedilir. Şifre güncellemesi, bağlantının kullanımı ve oturumların kaldırılması aynı transaction içinde gerçekleşir. İkinci ebeveynin doğrulama durumu mevcut aile üyeliği üzerinde tutulur, böylece çocuk ve profil ilişkileri korunur.

### `interests`

**Amaç:** Kayıt testinde seçilebilen ilgi alanlarının listesi. Hem ebeveyn hem çocuk ilgi alanları bu tablodan gelir. Frontend listeyi `GET /api/interests` ile çeker.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | İlgi alanının kimliği. Join tablolarında kullanılır. |
| `name` | `TEXT` | `UNIQUE`, `NOT NULL` | Ekranda görünen ad (ör. `Müzik`). |
| `icon` | `TEXT` | `NOT NULL`, varsayılan `'⭐'` | Emoji ikon (ör. `🎵`). Kayıt ekranında seçim kartında büyük gösterilir, adı altında yazar. |

Başlangıç verisi `backend/src/db/migrations/001_initial_schema.sql` içinde `INSERT ... ON CONFLICT (name) DO UPDATE SET icon = EXCLUDED.icon` ile eklenir. Yeni ilgi alanı eklemek ya da ikon değiştirmek için aynı biçimde bir `INSERT ... ON CONFLICT` içeren yeni bir migration dosyası eklenir; uygulanmış migration dosyaları değiştirilmez. Var olan satırı silmek, onu seçmiş kullanıcılar yüzünden foreign key hatası verir.

### `materials`

**Amaç:** Kayıt testindeki "Evde hangi materyaller var?" adımının seçenekleri. Frontend listeyi `GET /api/materials` ile çeker; her kartta ikon büyük, ad altında gösterilir.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | Materyalin kimliği. |
| `name` | `TEXT` | `UNIQUE`, `NOT NULL` | Ekranda görünen ad (ör. `Yapboz`). Seçilen adlar `users.materials` dizisine yazılır. |
| `icon` | `TEXT` | `NOT NULL` | Emoji ikon (ör. `🧩`). |

Başlangıç verisi `interests` ile aynı şekilde ilk migration içinde eklenir; değişiklik yeni bir migration ile yapılır. `users.materials` bu tabloya foreign key ile bağlı değildir: bir materyalin adını değiştirmek eski kayıtları güncellemez. Kayıtta gönderilen her adın bu tabloda olması gerekir, yoksa API `400` döner.

### `user_interests`

**Amaç:** Ebeveyn ile ilgi alanları arasındaki çoka-çok ilişki.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `user_id` | `INT` | `NOT NULL`, FK `users(id)` `ON DELETE CASCADE` | Kullanıcı silinirse satırları da silinir. |
| `interest_id` | `INT` | `NOT NULL`, FK `interests(id)` | Seçilen ilgi alanı. |

Birincil anahtar `(user_id, interest_id)`: aynı ilgi alanı bir kullanıcıya iki kez yazılamaz. API 0–50 benzersiz id kabul eder; "en az bir seçim" kuralı yalnızca frontend'dedir.

### `children`

**Amaç:** Kullanıcının çocukları. Her çocuk bir satırdır; kullanıcının kaç çocuğu olduğu satır sayısından çıkar (ayrı bir sayı kolonu yok).

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | Çocuğun kimliği. |
| `user_id` | `INT` | `NOT NULL`, FK `users(id)` `ON DELETE CASCADE` | Ebeveyn. |
| `name` | `TEXT` | — | Çocuğun adı. API'de zorunlu, `users.first_name` ile aynı kurallar. Kolon, bu alan eklenmeden önce yazılmış satırlar için `NULL` olabilir. |
| `gender` | `TEXT` | `CHECK (gender IN ('kiz', 'erkek'))` | Cinsiyet. API'de zorunlu. Eski satırlar için `NULL` olabilir. |
| `birth_date` | `DATE` | `NOT NULL` | Doğum tarihi (`YYYY-MM-DD`, API geçersiz günleri reddeder). Gelecekte olamaz, çocuk en fazla 18 yaşında olabilir ve her ebeveyn çocuktan en az 12 yaş büyük olmalıdır (`implausibleDates`, `backend/src/shared/family-rules.js`; frontend'de aynı kurallar `frontend/src/validation.ts`). Sunucu UTC'de çalıştığı için "bugün" bir gün ileri alınır. |
| `school` | `TEXT` | `CHECK (school IN ('anaokulu', 'ilkokul'))` | Gittiği okul. Okula gitmiyorsa `NULL`. |
| `disability` | `TEXT` | — | Engel durumu. API yalnızca sabit seçenekleri kabul eder (`backend/src/modules/children/schemas.js`, `DISABILITIES`: `İşitme`, `Görme`, `Fiziksel`, `Otizm`, `Dikkat eksikliği`, `Öğrenme güçlüğü`, `Down sendromu`, `Diğer`). Yoksa `NULL`. Bu kural eklenmeden önce yazılmış serbest metinler kolonda kalabilir. |
| `disability_detail` | `TEXT` | — | Engel detayı (ör. öğrenme güçlüğünün türü). API yalnızca seçilen engelin seçeneklerini kabul eder (`DISABILITY_DETAILS`, aynı dosya); Down sendromu ve Diğer için detay yoktur. Belirtilmezse ya da "Emin değilim" seçilirse `NULL`. Profilde yalnızca engel değişirse detay `NULL` olur. |
| `development_goals` | `TEXT[]` | `NOT NULL`, varsayılan `'{}'` | Ebeveynin çocuk için onayladığı gelişim hedefleri. |
| `assessment_completed` | `BOOLEAN` | `NOT NULL`, varsayılan `FALSE` | Hedef seçmeden tamamlanan testler dahil, çocuğun test durumunu tutar. |

**İndeksler:**

- `children_user_id_idx` — `user_id` üzerinde, bir kullanıcının çocuklarını bulmak için.

Her kullanıcının en az 1, en fazla 10 çocuğu olmalıdır (API'de `minItems: 1`, `maxItems: 10`). Kayıt ekranında çocuk sayısı 1–10 arası sayı olarak yazılır.

Test cevapları önizlemede gelişim hedefleri önermek için kullanılır. Çocuk profiline yalnızca testin tamamlanma durumu ve ebeveynin onayladığı hedefler yazılır. `002_remove_development_assessment.sql` önce eski testlerin tamamlanma durumunu aktarır, ardından cevapları, puanları ve önerileri içeren `development_assessment` sütununu siler.

### `child_interests`

**Amaç:** Çocuk ile ilgi alanları arasındaki çoka-çok ilişki.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `child_id` | `INT` | `NOT NULL`, FK `children(id)` `ON DELETE CASCADE` | Çocuk silinirse satırları da silinir. |
| `interest_id` | `INT` | `NOT NULL`, FK `interests(id)` | Seçilen ilgi alanı. |

Birincil anahtar `(child_id, interest_id)`.

### `activities`

**Amaç:** Haftalık planın etkinlik havuzu. `005_seed_activities.sql` ile eklenen, `006_complete_activity_catalog.sql` ile tamamlanan, `007_widen_activity_ages.sql` ile basit etkinlikleri 2 yaşa açılan ve `008_expand_activity_catalog.sql` ile 0–12 yaşa genişletilen katalog, altı gelişim alanının her birinde en az on iki etkinlik içerir. Her alanda malzeme gerektirmeyen ve bütün engel durumlarına (Diğer dahil) uyarlama notuyla uygun işaretlenmiş iki etkinlik vardır; bu sayede hiçbir çocuk için plan etkinliksiz kalmaz. Zorluk seviyeleri 1–3 arasındadır. Öz bakım etkinliklerinin ev malzemeleri de kayıt ekranında seçilebilir. Katalog değişiklikleri yeni bir migration ile yapılır.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `title` | `TEXT` | `UNIQUE`, `NOT NULL` | Etkinlik adı. |
| `domain` | `TEXT` | `CHECK` gelişim alanlarından biri | `DEVELOPMENT_GOALS` ile aynı adlar. |
| `difficulty` | `SMALLINT` | `CHECK 1–3` | Zorluk. |
| `min_age`, `max_age` | `SMALLINT` | `min_age <= max_age` | Tam yıl olarak yaş aralığı (sınırlar dahil). |
| `instructions` | `TEXT` | `NOT NULL` | Ebeveyne gösterilen talimat. |
| `materials` | `TEXT[]` | varsayılan `'{}'` | Gereken `materials.name` değerleri. Hepsi ailenin `users.materials` dizisinde olmalıdır. Boşsa malzeme gerekmez. |
| `interests` | `TEXT[]` | varsayılan `'{}'` | İlgili `interests.name` değerleri. Yalnızca sıralamada kullanılır. |
| `printable` | `BOOLEAN` | `NOT NULL`, varsayılan `false` | `015_printable_worksheets.sql` ile eklendi. `true` ise ailenin materyallerinde `Yazıcı` olduğunda etkinlik için çalışma kağıdı üretilebilir. `016_worksheet_activities.sql` her yaşa (2–12) ve her engele uygun iki kağıtlı etkinlik ekler: `Noktaları birleştir` (İnce Motor) ve `Labirentten çık` (Bilişsel); ikisinin tek malzemesi `Yazıcı`dır. `Çizgiyi takip et` de kağıtlıdır ama yazıcısız yapılabilir. |
| `worksheet_kind` | `TEXT` | `CHECK` `nokta-birlestir` ya da `labirent` | Etkinliğin kağıt türü. `NULL` ise türü Gemini seçer. |

### `activity_disabilities`

**Amaç:** Bir etkinliğin hangi engel durumuna uygun olduğu. Satır yoksa etkinlik o engele **uygun değildir**. `adaptation_note` doluysa yalnızca o engeldeki çocuğun ebeveynine gösterilir. Birincil anahtar `(activity_id, disability)`. `disability` değerleri `children.disability` seçenekleriyle aynıdır.

### `activity_disability_details`

**Amaç:** Engel detayı verilmiş çocuklar için `activity_disabilities` kuralının istisnaları (`012_disability_details.sql`). `suitable = TRUE` etkinliği o detaydaki çocuğa açar (engele uygun işaretli olmasa da), `FALSE` kapatır (ör. hiç görmeyen çocuğa taklit etkinlikleri). `adaptation_note` doluysa engelin notu yerine gösterilir; boşsa engelin notu kalır. Satır yoksa engelin kuralı geçerlidir. Birincil anahtar `(activity_id, disability, detail)`. Kapatılan satırda not olamaz. Uzman incelemesinden geçmemiştir. Testler her detay için her alanda malzemesiz bir etkinlik kaldığını doğrular.

### `weekly_plans`

**Amaç:** Bir çocuğun 7 günlük planı: `start_date` ve sonraki 6 gün. Yeni plan, bugünü kapsayan plan yoksa bugünden başlar. Güncel planın her günü bitmişse sıradaki plan onun son gününün ertesinden başlar. Bu yüzden planlar çakışmaz. `UNIQUE (child_id, start_date)` aynı anda gelen iki isteğin tek plan oluşturmasını sağlar. Çocuk silinince planları da silinir.

### `plan_days`

**Amaç:** Planın her günü: gelişim alanı, zorluk ve gerekçe. Birincil anahtar `(plan_id, date)`.

| Kolon | Açıklama |
|---|---|
| `domain`, `difficulty`, `reason` | Gemini'nin ya da yedek planlayıcının kararı. Plan oluştuktan sonra değişmez; gelişim testi yeniden çözülse de değişmez. |
| `activity_id` | Gün ilk açıldığında seçilen etkinlik. `NULL` ise gün henüz açılmamıştır. Sonraki açılışlar aynı etkinliği döner. |
| `feedback` | `kolay`, `uygun` veya `zor`. Yalnızca açılmış günde verilebilir (`CHECK`). |

**Etkinlik seçimi:** Uygun etkinlikler gereken bütün malzemeleri evde olan ve (çocuğun engel durumu varsa) o engele açıkça uygun işaretlenmiş etkinliklerdir; çocuğun engel detayı için `activity_disability_details` satırı varsa o satır karar verir. Bu koşullar gevşetilmez. Yaş bir filtre değildir: hiçbir etkinliğin aralığına girmeyen çocuğa da yaşına en yakın etkinlikler önerilir. Sıralama: önce yaş aralığına en yakın olanlar (aralığın içindekiler en önde), sonra çocuğun daha önce hiçbir güne sabitlenmemiş etkinlikleri, sonra çocuğun engel detayı için satırı olanlar, sonra zorluğu günün zorluğuna yakın olanlar, sonra çocuğun ilgi alanlarıyla en çok örtüşenler.

**Geçerli plan:** Tam 7 gün. Yalnızca çocuk için uygun etkinliği olan alanlar kullanılır. Uygun etkinliği olan her seçili hedef en az bir kez yer alır ve bu hedefler toplamda en az 4 gündür. Hedef yoksa tüm uygun alanlar kullanılabilir. Birden fazla alan varsa aynı alan iki gün üst üste gelmez. Gemini'nin yanıtı bu kurallarla doğrulanır. Yanıt geçersizse, hata verirse ya da 10 saniyede gelmezse aynı kurallara uyan yedek plan kurulur. Yedek planın zorluğu son 14 gündeki son geri bildirimden gelir: o günün zorluğu `kolay` ile bir artar, `zor` ile bir azalır (1–3). Geri bildirim yoksa zorluk 2'dir.

## Kullanıldığı yerler (`backend/src/modules/*/repository.js`)

| Endpoint | Sorgu | Not |
|---|---|---|
| `GET /api/interests` | `SELECT id, name, icon FROM interests ORDER BY id` | Kimlik doğrulama gerektirmez; kayıt ekranı açılırken çağrılır. |
| `GET /api/materials` | `SELECT id, name, icon FROM materials ORDER BY id` | Kimlik doğrulama gerektirmez; kayıt ekranı açılırken çağrılır. |
| `POST /api/register` | Aynı transaction içinde `users`, `user_interests`, `children`, `child_interests` ve `auth_sessions` kayıtlarını ekler | E-posta zaten varsa `409`. Olmayan bir ilgi alanı id'si foreign key hatası verir (`23503`), transaction geri alınır ve API `400` döner. |
| `POST /api/login` | E-posta ile `users` satırını okur, parola doğrulandıktan sonra `auth_sessions` kaydını ekler | Hash `bcrypt.compare` ile doğrulanır. Hatalıysa `401`. Başarıda `HttpOnly` oturum çerezi ayarlanır. |
| `GET /api/me` | `auth_sessions` ile `users` join'i | Geçerli oturumun `email` ve `familyId` değerlerini döndürür. Onayı eksik ikinci ebeveyne `email` ve `consentRequired: true` döner. |
| `POST /api/consent` | Giriş yapan ikinci ebeveynin `users` satırındaki onay alanlarını günceller | İlk onayı sunucu zamanıyla yazar. Onay tamamlanana kadar aile verisi uçları `403` döner. |
| `POST /api/logout` | Oturum kimliğiyle `DELETE FROM auth_sessions` | Oturum çerezini temizler ve `204` döndürür. |
| `POST /api/development-assessment/preview` | — | `answers` tam 12 öğe içerir. Kabul edilen değerler `0`, `1`, `2` ve `null`. Yanıt yalnızca öneri durumlarını içerir. |
| `GET /api/children` | Oturumdaki ebeveynin ailesine ait çocukları okur | Her çocuk için yaş, test durumu ve onaylanan hedefler döner. |
| `PUT /api/children/:id/development-assessment` | Çocuk ve aile kimliği üzerinden `UPDATE` | `answers` ve `developmentGoals` zorunlu. Test durumu ile onaylanan hedefleri kaydeder ve güncellenen çocuk profilini döner. |
| `GET /api/children/:id/weekly-plan` | Güncel planı okur, yazmaz | Güncel plan: bugünü kapsayan ya da daha ileride başlayan en yeni plan. Yanıt `POST` ile aynı. Plan yoksa ya da her gününde puanlanmış bir etkinlik varsa (bitmiş plan) `404` `{ error: "No plan for this week" }`. |
| `POST /api/children/:id/weekly-plan` | Güncel planı okur, yoksa ya da bitmişse `weekly_plans` + 7 `plan_days` satırını tek transaction içinde ekler (`ON CONFLICT DO NOTHING`). Bitmiş planın ardından gelen plan onun son gününün ertesinden başlar, yoksa bugünden. Ailede `Yazıcı` varsa, kurallar bozulmuyorsa 1. gün kağıtlı etkinliği olan bir alana denk getirilir ve o günün etkinliği kağıtlı olanlardan seçilir | Yanıt `{ id, startDate, days: [{ date, domain, difficulty, reason, feedback, activity }] }`. Gün açılmamışsa `activity` `null`. Çocuk ailede değilse `404`. Hiçbir alanda uygun etkinlik yoksa `422` `{ error: "No suitable activities for this child" }`. İsteğe bağlı gövde `{ checkIn: { energy, preference, challenge } }` (değerler `CHECK_IN` enum'ları) yalnızca yeni plan oluşurken prompt'a girer; geçersiz değer `400`. |
| `POST /api/children/:id/weekly-plan/days/:date/activity` | Uygun etkinliği seçer, `plan_days.activity_id` boşsa yazar | Yanıt tek gün: `activity` `{ id, title, instructions, materials, difficulty, adaptationNote, worksheet }`. `worksheet` etkinlik `printable` ve ailede `Yazıcı` varsa `true`. Gelecek bir gün, önceki günde puanlanmış bir etkinlik olunca açılır; yoksa `400` `{ error: "Finish the previous day first" }`. Planda olmayan gün `404`, o alanda uygun etkinlik kalmamışsa `422`. |
| `POST /api/children/:id/weekly-plan/days/:date/plain-activity` | Açılmış ama puanlanmamış, çalışma kağıdı teklif edilen etkinliği aynı alandan `printable` olmayan bir etkinlikle değiştirir | Yanıt tek gün. Etkinlikte kağıt teklifi yoksa ya da puanlanmışsa `409`, planda olmayan gün `404`, uygun etkinlik yoksa `422`. Değiştirilen etkinlik "yapıldı" sayılmaz. |
| `POST /api/children/:id/worksheets` | `activities.printable`, ailenin `users.materials` dizisi ve çocuğun ilgi alanlarını okur, hiçbir şey yazmaz | Gövde `{ activityId, difficulty: 1-3 }`. Gemini yaş, ilgi alanları ve zorluğa göre türü (`nokta-birlestir`, `labirent`), şekli ya da temayı, başlığı ve notu seçer; Gemini yoksa yapay zekasız seçim yapılır. Yanıt `{ kind, title, note, dots? , maze? }`. Kağıtlar sunucuda saklanmaz. Çocuk ailede değilse `404`, etkinlik yazdırılabilir değilse `400`, ailede `Yazıcı` yoksa `422`, aile dakikada 10 isteği aşarsa `429`. |
| `PUT /api/children/:id/weekly-plan/days/:date/feedback` | `UPDATE plan_days SET feedback` (yalnızca açılmış gün) | Gövde `{ feedback }`. Açılmamış gün `409`, planda olmayan gün `404`. Tekrar gönderilirse geri bildirim değişir. |

`POST /api/register` gövdesi:

```json
{
  "email": "ayse@ornek.com",
  "password": "en-az-8-karakter",
  "firstName": "Ayşe",
  "lastName": "Yılmaz",
  "role": "anne",
  "birthDate": "1990-03-15",
  "interests": [1, 4],
  "materials": ["Oyun hamuru", "Yapboz"],
  "dailyMinutes": 30,
  "consent": true,
  "termsAccepted": true,
  "consentVersion": "dev-1",
  "partner": {
    "email": "mehmet@ornek.com", "password": "en-az-8-karakter",
    "firstName": "Mehmet", "lastName": "Yılmaz", "birthDate": "1988-07-01", "interests": [2, 3]
  },
  "children": [
    { "name": "Can", "gender": "erkek", "birthDate": "2020-05-01", "school": "anaokulu", "disability": null, "interests": [2, 5], "developmentGoals": ["Bilişsel Gelişim", "Dil Gelişimi"] }
  ]
}
```

`partner` isteğe bağlıdır (aile hesabı). Gelirse aynı transaction içinde `family_id` hesabı açan kullanıcı olan ikinci bir `users` satırı ve onun `user_interests` satırları eklenir. Ad, soyad, doğum tarihi ve ilgi alanları ana kullanıcıyla aynı kurallarla zorunludur; rol otomatik olarak diğer roldür. E-postası ana e-postayla aynıysa `400`, zaten kayıtlıysa `409` döner ve hiçbir satır kalmaz.

`dailyMinutes` kayıt isteğinin kökünde zorunludur. Tüm çocuklar için toplam süreyi belirtir ve 0 ile 1440 arasında bir tam sayı olmalıdır.

Kayıt için `consent` ve `termsAccepted` değerleri `true` olmalıdır. `consentVersion`, `GET /api/consent` yanıtındaki sürümle eşleşmelidir. İkinci ebeveyn aynı alanları kendi oturumundan `POST /api/consent` isteğiyle gönderir.

Kayıt isteği 0–18 yaşındaki tüm çocuklar için `developmentAnswers` alanını içerebilir. Önceki kayıt istemcileri bu alan olmadan çalışmaya devam eder. Bir alanda cevaplardan biri `null` ise alan puanı da `null` saklanır. Diğer cevap 2 ise sonuç `provisional`, aksi durumda `observe` olur. Puanlar ve ham cevaplar profil API yanıtında yer almaz.

## Şema yönetimi

Şema `backend/src/db/migrations/` altındaki numaralı SQL dosyalarıyla yönetilir (`backend/src/db/migrate.js`). Backend her açılışta:

- Uygulanan dosya adlarını `users` tablosunun açıklamasındaki `biltag:migrations=` satırından okur. Bekleyen dosyaları ad sırasıyla çalıştırır.
- Eski `biltag_migration_history` şeması veya `schema_migrations` tablosu varsa dosya adlarını aynı transaction içinde tablo açıklamasına aktarır ve eski kayıt yerlerini kaldırır.
- Tüm bekleyen dosyaları tek transaction içinde uygular; biri hata verirse hiçbiri uygulanmaz ve backend açılmaz.
- Aynı anda birden fazla backend açılırsa advisory lock sayesinde migration'ları yalnızca biri çalıştırır.

Veritabanı yedeklerine tablo açıklamalarını dahil et. `users` açıklamasını düzenlerken `biltag:migrations=` satırını koru.

Kurallar:

- Şema değişikliği için yeni dosya ekle: `002_<kisa_aciklama>.sql`. Uygulanmış bir dosyayı asla değiştirme; değişiklik zaten uygulanmış veritabanlarına ulaşmaz.
- `001_initial_schema.sql`, migration sistemi gelmeden önce her açılışta çalışan şemadır. Tüm ifadeleri idempotent olduğu için o dönemde oluşturulmuş veritabanları da bu dosyayı sorunsuz uygular.

## Veritabanına bağlanma

Compose yığını çalışırken:

```sh
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Bir tabloyu görmek için `psql` içinde `\d users` (veya `\d children` vb.) çalıştır. Tüm tablolar için `\dt`.
