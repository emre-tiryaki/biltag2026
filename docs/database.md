# Veritabanı

Uygulama **PostgreSQL 17** kullanır (`docker-compose.yml` içindeki `db` servisi, `postgres:17-alpine` imajı). Veriler `pgdata` adlı Docker volume'ünde kalıcı tutulur.

Backend veritabanına `pg` kütüphanesinin bağlantı havuzu (`pg.Pool`) ile, `DATABASE_URL` ortam değişkeni üzerinden bağlanır. Bağlantı bilgileri `.env` dosyasında tanımlıdır (örnek: `.env.example`).

## Şema diyagramı

```mermaid
erDiagram
    users {
        SERIAL id PK "Otomatik artan birincil anahtar"
        TEXT email UK "Benzersiz, küçük harfe çevrilmiş e-posta"
        TEXT password_hash "bcrypt ile hashlenmiş parola"
        TIMESTAMPTZ created_at "Kayıt zamanı, varsayılan now()"
    }
```

Şu an şemada tek tablo var. Tablolar arası ilişki (foreign key) yok.

## Tablolar

### `users`

**Amaç:** Uygulamaya kayıt olan kullanıcıları ve giriş için gereken kimlik bilgilerini saklar. E-posta/parola tabanlı kimlik doğrulamanın tek veri kaynağıdır.

| Kolon | Tip | Kısıtlar | Açıklama |
|---|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` | Kullanıcının benzersiz kimliği. JWT içine `id` olarak yazılır. |
| `email` | `TEXT` | `UNIQUE`, `NOT NULL` | Kullanıcının e-posta adresi. Kayıt ve girişte küçük harfe çevrilir, bu yüzden büyük/küçük harf farkı aynı hesabı gösterir. En fazla 254 karakter (API doğrulaması). |
| `password_hash` | `TEXT` | `NOT NULL` | Parolanın bcrypt hash'i (cost 10). Düz parola hiçbir zaman saklanmaz. Parola 8–72 karakter olmalıdır; bcrypt 72 byte sonrasını yok sayar. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, varsayılan `now()` | Hesabın oluşturulduğu zaman (saat dilimi bilgisiyle). |

**İndeksler:**

- `users_pkey` — `id` üzerinde, birincil anahtar ile otomatik oluşur.
- `users_email_key` — `email` üzerinde, `UNIQUE` kısıtı ile otomatik oluşur. Girişteki `WHERE email = $1` sorgusu bu indeksi kullanır.

**Kullanıldığı yerler (`backend/src/app.js`):**

| Endpoint | Sorgu | Not |
|---|---|---|
| `POST /api/register` | `INSERT INTO users (email, password_hash) ... ON CONFLICT (email) DO NOTHING RETURNING id` | E-posta zaten varsa satır dönmez, API `409` döner. |
| `POST /api/login` | `SELECT id, password_hash FROM users WHERE email = $1` | Hash `bcrypt.compare` ile doğrulanır. Hatalıysa `401`. |
| `GET /api/me` | — | Veritabanına gitmez. Bilgiyi JWT'den okur. |

## Şema yönetimi

Migration aracı yok. Tablo, backend her açıldığında `backend/src/server.js` içinde `CREATE TABLE IF NOT EXISTS` ile oluşturulur. Bu yüzden:

- Var olan tabloya yeni kolon eklemek bu sorguyla olmaz; tablo zaten var olduğu için sorgu hiçbir şey yapmaz.
- `server.js` içindeki nota göre tablolar çoğaldığında bir migration aracına geçilecek.

## Veritabanına bağlanma

Compose yığını çalışırken:

```sh
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Tabloyu görmek için `psql` içinde `\d users` çalıştır.
