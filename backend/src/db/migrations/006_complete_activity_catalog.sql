INSERT INTO materials (name, icon) VALUES
  ('Su', '💧'),
  ('Sabun', '🧼'),
  ('El havlusu', '🧺'),
  ('Diş fırçası', '🪥'),
  ('Diş macunu', '🪥'),
  ('Oyuncaklar', '🧸'),
  ('Fermuarlı mont', '🧥'),
  ('Kırılmaz tabak', '🍽️'),
  ('Kaşık', '🥄'),
  ('Peçete', '🍴'),
  ('Günlük kıyafetler', '👕')
ON CONFLICT (name) DO NOTHING;

INSERT INTO activities (title, domain, difficulty, min_age, max_age, materials, interests, instructions) VALUES
  ('Resimdeki nesneyi tarif et', 'Dil Gelişimi', 3, 5, 6, ARRAY['Kitaplar'], ARRAY['Kitaplar'],
   'Resimli bir kitapta bir nesne seçin. Adını söylemeden rengini, şeklini ve ne işe yaradığını tarif edin. Çocuğunuz nesneyi bulsun. Sonra o bir nesne seçip tarif etsin, siz bulun.'),
  ('Ortak resim', 'Sosyal ve Duygusal Gelişim', 3, 5, 6, ARRAY['Boya kalemleri', 'Renkli kağıt'], ARRAY['Resim'],
   'Bir kağıda birlikte ne çizmek istediğinize karar verin. Sırayla resme bir ayrıntı ekleyin. Farklı fikirleriniz varsa ikisine de resimde nasıl yer açabileceğinizi konuşun.')
ON CONFLICT (title) DO NOTHING;

UPDATE activities AS a
SET materials = requirements.materials
FROM (VALUES
  ('El yıkama adımları', ARRAY['Su', 'Sabun', 'El havlusu']),
  ('Diş fırçalama şarkısı', ARRAY['Diş fırçası', 'Diş macunu']),
  ('Oyuncakları yerleştir', ARRAY['Oyuncaklar']),
  ('Montunu kendin giy', ARRAY['Fermuarlı mont']),
  ('Sofrayı kurmaya yardım', ARRAY['Kırılmaz tabak', 'Kaşık', 'Peçete']),
  ('Giyinme sırası', ARRAY['Günlük kıyafetler'])
) AS requirements(title, materials)
WHERE a.title = requirements.title AND a.domain = 'Öz Bakım Becerileri';
