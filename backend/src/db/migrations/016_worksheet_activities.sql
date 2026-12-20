-- A worksheet activity for every age from 2 and every disability, so a family with a printer always
-- gets one (the plan's first day prefers it). worksheet_kind fixes the sheet; NULL lets Gemini pick.

ALTER TABLE activities ADD COLUMN worksheet_kind TEXT CHECK (worksheet_kind IN ('nokta-birlestir', 'labirent'));

INSERT INTO activities (title, domain, difficulty, min_age, max_age, instructions, materials, interests, printable, worksheet_kind, steps) VALUES
('Noktaları birleştir', 'İnce Motor Gelişimi', 2, 2, 12,
 'Hazırladığımız kağıdı yazdırın. Çocuğunuz numaralı noktaları sırayla birleştirip ortaya çıkan resmi bulsun, sonra isterse boyasın.',
 '{Yazıcı}', '{Resim}', TRUE, 'nokta-birlestir',
 $s$[{"text": "\"Kağıdı hazırla\" düğmesiyle kağıdı hazırlayıp yazdırın.", "scene": "prepare"}, {"text": "Kağıdı masaya koyun ve eline bir kalem verin. 1 numaralı büyük noktayı birlikte bulun.", "scene": "draw"}, {"text": "Noktaları sırayla birleştirsin. Sayıları birlikte yüksek sesle sayın.", "scene": "count"}, {"text": "Takılırsa sıradaki sayıyı parmağınızla gösterin, onun yerine çizmeyin.", "scene": "trace"}, {"text": "Resim ortaya çıkınca ne olduğunu tahmin etsin, sonra isterse boyasın.", "scene": "cheer"}]$s$::jsonb),
('Labirentten çık', 'Bilişsel Gelişim', 2, 2, 12,
 'Hazırladığımız labirent kağıdını yazdırın. Çocuğunuz önce parmağıyla, sonra kalemle başlangıçtan bitişe giden yolu bulsun.',
 '{Yazıcı}', '{Oyunlar,Yapboz}', TRUE, 'labirent',
 $s$[{"text": "\"Kağıdı hazırla\" düğmesiyle labirenti hazırlayıp yazdırın.", "scene": "prepare"}, {"text": "Başlangıçtaki ve bitişteki resimleri birlikte bulun: kim nereye gidecek?", "scene": "guess"}, {"text": "Önce parmağıyla yolu izlesin. Duvara gelince geri dönüp başka bir yol denesin.", "scene": "trace"}, {"text": "Yolu bulunca kalemle çizsin.", "scene": "draw"}, {"text": "Bitişe ulaşınca kutlayın. İsterse yeni bir labirent hazırlayın.", "scene": "cheer"}]$s$::jsonb);

-- Not yet reviewed by an expert, like the other disability rows (see docs/database.md).
INSERT INTO activity_disabilities (activity_id, disability, adaptation_note)
SELECT a.id, v.disability, v.note
FROM activities a
CROSS JOIN (VALUES
  ('İşitme', 'Adımları göstererek anlatın; yolu ya da sıradaki noktayı parmağınızla gösterin.'),
  ('Görme', 'Kağıdı büyük basın, kalın uçlu ve koyu renkli bir kalem kullanın.'),
  ('Fiziksel', 'Kalın bir kalem verin ve kağıdı kaymaması için masaya bantlayın.'),
  ('Otizm', 'Başlamadan ne yapacağınızı ve bitince ne olacağını kısaca anlatın.'),
  ('Dikkat eksikliği', 'Kolay bir kağıtla başlayın; gerekirse araya kısa molalar verin.'),
  ('Öğrenme güçlüğü', 'Acele ettirmeyin; sayıları ya da yolu birlikte, yüksek sesle izleyin.'),
  ('Down sendromu', 'Kolay bir kağıtla başlayın ve her adımı övün.'),
  ('Diğer', 'Kağıdı çocuğunuzun ihtiyacına göre birlikte ya da parça parça tamamlayın.')
) AS v(disability, note)
WHERE a.title IN ('Noktaları birleştir', 'Labirentten çık');

INSERT INTO activity_disability_details (activity_id, disability, detail, suitable, adaptation_note)
SELECT a.id, v.disability, v.detail, v.suitable, v.note
FROM (VALUES
  ('Noktaları birleştir', 'Görme', 'Hiç görmüyor', FALSE, NULL),
  ('Labirentten çık', 'Görme', 'Hiç görmüyor', FALSE, NULL),
  ('Noktaları birleştir', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', FALSE, NULL),
  ('Labirentten çık', 'Fiziksel', 'Kollarını ve ellerini kullanmakta zorlanıyor', TRUE, 'Yolu o söylesin, siz parmağınızla ya da kalemle izleyin.')
) AS v(title, disability, detail, suitable, note)
JOIN activities a ON a.title = v.title;
