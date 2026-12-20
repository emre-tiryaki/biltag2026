-- The parent may say more about the disability (e.g. which learning difficulty). Values come from
-- DISABILITY_DETAILS in backend/src/modules/children/schemas.js; NULL when not given.
ALTER TABLE children ADD COLUMN disability_detail TEXT;

-- Overrides activity_disabilities for children with that detail: suitable adds or removes the
-- activity, and a note replaces the disability's note. No row means the disability's rule applies.
CREATE TABLE activity_disability_details (
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  disability TEXT NOT NULL,
  detail TEXT NOT NULL,
  suitable BOOLEAN NOT NULL,
  adaptation_note TEXT,
  PRIMARY KEY (activity_id, disability, detail),
  CHECK (suitable OR adaptation_note IS NULL)
);

-- Not yet reviewed by an expert, like the disability rows (see docs/database.md).
INSERT INTO activity_disability_details (activity_id, disability, detail, suitable, adaptation_note)
SELECT a.id, v.disability, v.detail, v.suitable, v.note
FROM (VALUES
  ('Tekerleme tekrarı', 'İşitme', 'Hafif ya da orta düzey', TRUE, 'Yüzünüzü görebileceği yerde, yavaş ve net söyleyin.'),
  ('Şarkıda boşluğu doldur', 'İşitme', 'Hafif ya da orta düzey', TRUE, 'Sessiz bir ortamda, yüzünüzü görebileceği yerde söyleyin.'),
  ('Resimli kitap sohbeti', 'İşitme', 'Hafif ya da orta düzey', TRUE, 'Yüzünüzü görebileceği yerde oturun; adlandırırken resmi de gösterin.'),
  ('Dur ve dans et', 'İşitme', 'Hafif ya da orta düzey', TRUE, 'Müziği kestiğinizde el işaretiyle de "dur" deyin.'),
  ('Yavaş mı hızlı mı?', 'İşitme', 'İleri düzey', TRUE, 'Yavaş, hızlı ve dur için üç el işareti belirleyin; komutları işaretle verin.'),
  ('Ne yapıyorum?', 'İşitme', 'İleri düzey', TRUE, 'İşleri yaparken gösterin; işaretle ya da göstererek verdiği cevapları kabul edin.'),
  ('Bugünün en güzel anı', 'İşitme', 'İleri düzey', TRUE, 'İşaretle, resim çizerek ya da göstererek anlatmasına izin verin.'),
  ('Günün teşekkürü', 'İşitme', 'İleri düzey', TRUE, 'Teşekkürü işaretle ya da sarılarak iletmesi de yeterli.'),

  ('Bloklardan kule', 'Görme', 'Az görüyor', TRUE, 'Büyük ve renkleri belirgin bloklar seçin; açık renkli bir zeminde oynayın.'),
  ('Renklerine göre ayır', 'Görme', 'Az görüyor', TRUE, 'Büyük ve renkleri birbirinden çok farklı bloklar seçin; iyi aydınlatılmış bir yerde oynayın.'),
  ('Resimli kitap sohbeti', 'Görme', 'Az görüyor', TRUE, 'Büyük ve net resimli kitaplar seçin; kitabı yüzüne yakın tutmasına izin verin.'),
  ('Top yuvarla, yakala', 'Görme', 'Az görüyor', TRUE, 'Büyük ve parlak renkli bir top kullanın; yuvarlamadan önce adını söyleyin.'),
  ('Duygu yüzleri', 'Görme', 'Az görüyor', TRUE, 'Yüzünüzü ona yakın tutun; ifadeleri abartarak yapın.'),
  -- these rely on watching and copying
  ('Ayna hareketleri', 'Görme', 'Hiç görmüyor', FALSE, NULL),
  ('Sırayla taklit', 'Görme', 'Hiç görmüyor', FALSE, NULL),
  ('Havada harf çiz', 'Görme', 'Hiç görmüyor', FALSE, NULL),

  ('Hayvan bilmecesi', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Tekerleme tekrarı', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Şarkıda boşluğu doldur', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Günümü anlat', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Hikâye zinciri', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Tersini söyle', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Duygu yüzleri', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, NULL),
  ('Parmak selamlaşması', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, 'Yapabildiği parmaklarla başlayın; zorlanırsa elini nazikçe destekleyin.'),
  ('Resimli kitap sohbeti', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Tekerleme tekrarı', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Hamurdan toplar ve yılanlar', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Parmak oyunu', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Bloklardan kule', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Avuca şekil çiz', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Yapboz zamanı', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Renklerine göre ayır', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Duygu yüzleri', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Sırayla kule', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, NULL),
  ('Top yuvarla, yakala', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, 'Karşılıklı oturarak yapın; ayakta atma adımını atlayın.'),
  ('Ayna hareketleri', 'Fiziksel', 'Yürümekte zorlanıyor', TRUE, 'Oturarak yapın; kol, baş ve yüz hareketleri seçin.'),

  ('Hayvan bilmecesi', 'Otizm', 'Konuşarak iletişim kuruyor', TRUE, 'İpuçlarını kısa ve somut tutun; tahmin etmesi için acele ettirmeyin.'),
  ('Tekerleme tekrarı', 'Otizm', 'Konuşarak iletişim kuruyor', TRUE, 'Her gün aynı tekerlemeyle başlayın.'),
  ('Günümü anlat', 'Otizm', 'Konuşarak iletişim kuruyor', TRUE, 'Her akşam aynı saatte ve aynı üç soruyla yapın.'),
  ('Ne yapıyorum?', 'Otizm', 'Az konuşuyor ya da hiç konuşmuyor', TRUE, 'Göstererek, işaretle ya da resim kartıyla verdiği cevapları kabul edin.'),
  ('Bugünün en güzel anı', 'Otizm', 'Az konuşuyor ya da hiç konuşmuyor', TRUE, 'Günün fotoğraflarına ya da eşyalarına bakarak seçmesini isteyin; göstermesi yeterli.'),
  ('Büyük mü küçük mü?', 'Otizm', 'Az konuşuyor ya da hiç konuşmuyor', TRUE, 'Göstererek seçmesi yeterli; sözle cevap beklemeyin.'),
  ('Resimli kitap sohbeti', 'Otizm', 'Az konuşuyor ya da hiç konuşmuyor', TRUE, 'Resimleri göstermesi yeterli; adlarını siz söyleyin.'),

  ('Alkışları say', 'Dikkat eksikliği', 'Dikkatini toplamakta zorlanıyor', TRUE, 'Bir ile üç alkışla, kısa turlarla yapın; her doğru cevapta övün.'),
  ('Yapboz zamanı', 'Dikkat eksikliği', 'Dikkatini toplamakta zorlanıyor', TRUE, 'Az parçalı bir yapbozla başlayın; dikkat dağıtan eşyaları kaldırın.'),
  ('Renklerine göre ayır', 'Dikkat eksikliği', 'Dikkatini toplamakta zorlanıyor', TRUE, 'İki renkle ve az blokla başlayın.'),
  ('Top yuvarla, yakala', 'Dikkat eksikliği', 'Yerinde duramıyor', TRUE, 'Kısa turlar yapın; hareket isteğini oyuna yönlendirin.'),
  ('Çizgide denge', 'Dikkat eksikliği', 'Yerinde duramıyor', TRUE, 'Her turdan sonra kısa bir mola verin.'),
  ('Heykel ol', 'Dikkat eksikliği', 'Yerinde duramıyor', TRUE, 'Donma süresini kısa tutun; başarınca hemen övün.'),
  ('Evde parkur', 'Dikkat eksikliği', 'Yerinde duramıyor', TRUE, 'Parkuru kısa tutun; her turda tek bir kural ekleyin.'),
  ('Tek ayak ve zıplama', 'Dikkat eksikliği', 'Yerinde duramıyor', TRUE, NULL),
  ('Alkışları say', 'Dikkat eksikliği', 'İkisi birden', TRUE, 'Bir ile üç alkışla, kısa turlarla yapın; her doğru cevapta övün.'),
  ('Heykel ol', 'Dikkat eksikliği', 'İkisi birden', TRUE, 'Donma süresini kısa tutun; başarınca hemen övün.'),
  ('Top yuvarla, yakala', 'Dikkat eksikliği', 'İkisi birden', TRUE, 'Kısa turlar yapın; hareket isteğini oyuna yönlendirin.'),

  ('Tekerleme tekrarı', 'Öğrenme güçlüğü', 'Okuma (disleksi)', TRUE, 'Uyaklı sözcükleri vurgulayın; sesleri fark etmek okumaya hazırlar.'),
  ('Şarkıda boşluğu doldur', 'Öğrenme güçlüğü', 'Okuma (disleksi)', TRUE, 'Boşluğu uyaklı bir sözcükle bırakın.'),
  ('Resimli kitap sohbeti', 'Öğrenme güçlüğü', 'Okuma (disleksi)', TRUE, 'Okumayı siz yapın; o resimler üzerinden anlatsın.'),
  ('Hikâye zinciri', 'Öğrenme güçlüğü', 'Okuma (disleksi)', TRUE, 'Hikâyeyi sözlü kurun; yazı beklemeyin.'),
  ('Kelime zinciri', 'Öğrenme güçlüğü', 'Okuma (disleksi)', TRUE, 'Sözcüğün son sesini uzatarak söyleyin.'),
  ('Hamurdan toplar ve yılanlar', 'Öğrenme güçlüğü', 'Yazma (disgrafi)', TRUE, 'El kaslarını güçlendirir; acele ettirmeden yapın.'),
  ('Parmak oyunu', 'Öğrenme güçlüğü', 'Yazma (disgrafi)', TRUE, NULL),
  ('Avuca şekil çiz', 'Öğrenme güçlüğü', 'Yazma (disgrafi)', TRUE, NULL),
  ('Çizgiyi takip et', 'Öğrenme güçlüğü', 'Yazma (disgrafi)', TRUE, 'Kalın bir kalemle, büyük çizgilerle başlayın.'),
  ('Alkışları say', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Sayarken parmaklarıyla da göstermesini isteyin.'),
  ('Renklerine göre ayır', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Gruplardaki blokları birlikte sayın.'),
  ('Örüntüyü devam ettir', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Kısa örüntülerle başlayın; sırayı sesli söyleyin.'),
  ('Kaç adım?', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Adımları sesli ve birlikte sayın.'),
  ('Market hesabı', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Küçük sayılarla, gerçek nesneler üzerinde yapın.'),
  ('Dokun ve say', 'Öğrenme güçlüğü', 'Matematik (diskalkuli)', TRUE, 'Saydığı sayıyı parmaklarıyla da göstersin.')
) AS v(title, disability, detail, suitable, note)
JOIN activities a ON a.title = v.title
ON CONFLICT (activity_id, disability, detail) DO NOTHING;
