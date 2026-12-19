-- Simple, safe activities also suit 2-year-olds; the catalog used to start at 3.
UPDATE activities SET min_age = 2
WHERE title IN (
  'Renklerine göre ayır',
  'Yapboz zamanı',
  'Resimli kitap sohbeti',
  'Tekerleme tekrarı',
  'Hamurdan toplar ve yılanlar',
  'Parmak oyunu',
  'Bloklardan kule',
  'Hayvan yürüyüşü',
  'Dur ve dans et',
  'Top yuvarla, yakala',
  'Duygu yüzleri',
  'El yıkama adımları',
  'Diş fırçalama şarkısı',
  'Oyuncakları yerleştir'
);
