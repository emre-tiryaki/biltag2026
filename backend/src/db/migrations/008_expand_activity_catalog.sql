-- Grows the catalog to babies (0–2) and school-age children (up to 12), and adds two material-free
-- activities per domain that suit every disability, so every child always gets a suggestion.

INSERT INTO activities (title, domain, difficulty, min_age, max_age, materials, interests, instructions) VALUES
-- Bilişsel Gelişim
('Büyük mü küçük mü?', 'Bilişsel Gelişim', 1, 2, 8, '{}', '{Oyunlar}',
 'Evden iki eşya seçin, örneğin bir kaşık ve bir yastık. Çocuğunuz hangisinin büyük, hangisinin küçük olduğunu göstersin ya da söylesin. Sonra ağır-hafif, yumuşak-sert gibi yeni karşılaştırmalar deneyin.'),
('Dokun ve say', 'Bilişsel Gelişim', 2, 3, 8, '{}', '{Oyunlar}',
 'Çocuğunuzun eline ya da omzuna birkaç kez hafifçe dokunun. Kaç kez dokunduğunuzu söylesin ya da parmaklarıyla göstersin. Bir ile üç arasında başlayın, bildikçe sayıyı artırın.'),
('Ce-ee oyunu', 'Bilişsel Gelişim', 1, 0, 1, '{}', '{Oyunlar}',
 'Yüzünüzü ellerinizle kapatın ve "Nerede?" diye sorun. Ellerinizi açıp gülümseyerek "Ce-ee!" deyin. Bebeğiniz sizi beklemeyi ve tekrar görmeyi öğrenir; birkaç tur tekrarlayın.'),
('Saklanan oyuncak', 'Bilişsel Gelişim', 1, 0, 2, '{Oyuncaklar}', '{Oyunlar}',
 'Çocuğunuz izlerken sevdiği bir oyuncağı bir örtünün altına saklayın. Örtüyü kaldırıp oyuncağı bulmasını bekleyin. Bulunca birlikte sevinin, sonra başka bir yere saklayın.'),
('Bilmece sor, bilmece çöz', 'Bilişsel Gelişim', 2, 6, 10, '{}', '{Oyunlar,Hayvanlar}',
 'Evdeki bir eşyayı ya da bir hayvanı üç ipucuyla anlatın. Çocuğunuz tahmin etsin. Sonra o bir bilmece hazırlasın, siz bulun.'),
('Kaç adım?', 'Bilişsel Gelişim', 2, 6, 10, '{}', '{Oyunlar,Bilim}',
 'Odanın bir ucundan diğerine kaç adım olduğunu önce tahmin edin. Sonra birlikte sayarak yürüyün. Tahminle sonucu karşılaştırın ve başka bir mesafe için tekrar deneyin.'),
('Market hesabı', 'Bilişsel Gelişim', 3, 7, 12, '{}', '{Yemek,Oyunlar}',
 'Evdeki birkaç yiyeceğe hayali fiyat verin. Çocuğunuz iki üç ürün seçip toplam tutarı hesaplasın. Sonra "10 lira verirsem ne kadar para üstü alırım?" diye sorun.'),
-- Dil Gelişimi
('Ne yapıyorum?', 'Dil Gelişimi', 1, 1, 6, '{}', '{}',
 'Gün içinde yaptığınız işleri kısa cümlelerle anlatın: "Şimdi bardağı yıkıyorum." Sonra çocuğunuza "Sen ne yapıyorsun?" diye sorun. Sözcükle, işaretle ya da göstererek verdiği her cevabı kabul edin.'),
('Bugünün en güzel anı', 'Dil Gelişimi', 2, 3, 12, '{}', '{}',
 'Akşam birlikte oturun ve günün en güzel anını sırayla anlatın. "Ne oldu, kiminleydin, ne hissettin?" diye sorarak anlatımı genişletin. Siz de kendi anınızı paylaşın.'),
('Sesleri taklit et', 'Dil Gelişimi', 1, 0, 2, '{}', '{Hayvanlar,Müzik}',
 'Bebeğinizle yüz yüze gelin ve "ba-ba", "ma-ma" gibi heceler ya da hayvan sesleri çıkarın. Onun çıkardığı sesleri siz de tekrarlayın. Sırayla ses çıkarmak konuşmanın temelidir.'),
('Şarkıda boşluğu doldur', 'Dil Gelişimi', 1, 2, 4, '{}', '{Müzik}',
 'Çocuğunuzun bildiği bir şarkıyı söyleyin ve bir satırın son sözcüğünde durun. Eksik sözcüğü onun söylemesini bekleyin. Bildikçe daha çok sözcüğü ona bırakın.'),
('Tersini söyle', 'Dil Gelişimi', 2, 4, 7, '{}', '{Oyunlar}',
 'Bir sözcük söyleyin, çocuğunuz tersini bulsun: büyük-küçük, sıcak-soğuk, açık-kapalı. Zorlanırsa hareketle ipucu verin. Sonra o sözcük söylesin, siz tersini bulun.'),
('Kelime zinciri', 'Dil Gelişimi', 3, 7, 12, '{}', '{Oyunlar,Kitaplar}',
 'Bir sözcük söyleyin. Çocuğunuz son harfle başlayan yeni bir sözcük bulsun: kalem, masa, armut. Sırayla devam edin ve zinciri ne kadar uzattığınızı sayın.'),
('Resimli günlük', 'Dil Gelişimi', 2, 6, 12, '{"Boya kalemleri","Renkli kağıt"}', '{Resim,Kitaplar}',
 'Çocuğunuz günün bir olayını kağıda çizsin. Sonra resmini size anlatsın; yazabiliyorsa altına bir iki cümle yazsın. Günlükleri biriktirip haftanın sonunda birlikte bakın.'),
-- İnce Motor Gelişimi
('Parmak selamlaşması', 'İnce Motor Gelişimi', 1, 2, 7, '{}', '{Oyunlar,Müzik}',
 'Başparmakla diğer parmakları sırayla birbirine dokundurun; her parmak "merhaba" desin. Önce yavaş, sonra biraz hızlı yapın. İki eliyle aynı anda denemesi bir sonraki adımdır.'),
('Havada harf çiz', 'İnce Motor Gelişimi', 2, 4, 10, '{}', '{Oyunlar}',
 'İşaret parmağınızla havaya büyük bir daire, çizgi ya da harf çizin. Çocuğunuz aynısını çizsin. Sonra o çizsin, siz ne çizdiğini tahmin edin.'),
('Tut ve bırak', 'İnce Motor Gelişimi', 1, 0, 2, '{Oyuncaklar}', '{Oyunlar}',
 'Bebeğinize küçük elinin kavrayabileceği, ağzına sığmayacak büyüklükte bir oyuncak uzatın. Tutmasını, sonra bir kaba bırakmasını bekleyin. Bıraktığında alkışlayın ve tekrar verin.'),
('Kâğıt yırtma', 'İnce Motor Gelişimi', 1, 1, 3, '{"Renkli kağıt"}', '{Resim}',
 'Renkli kağıdı küçük parçalara yırtmasına izin verin. İki eliyle tutup çekmeyi gösterin. Parçaları sonra bir kutuya toplayın ya da bir kağıda serpip resim yapın.'),
('Kaşıkla taşı', 'İnce Motor Gelişimi', 2, 2, 4, '{Kaşık}', '{Yemek}',
 'İki kabın birine küçük ve güvenli nesneler koyun, örneğin makarna. Çocuğunuz kaşıkla nesneleri diğer kaba taşısın. Dökülürse sorun değil; birlikte toplayın.'),
('Harf kopyala', 'İnce Motor Gelişimi', 2, 5, 8, '{"Boya kalemleri","Renkli kağıt"}', '{Resim}',
 'Kağıda büyük harflerle çocuğunuzun adını yazın. Altına harfleri kopyalasın. Kalemi doğru tutmasına yardım edin ve her harften sonra övün.'),
('Kâğıttan kayık', 'İnce Motor Gelişimi', 3, 7, 12, '{"Renkli kağıt"}', '{Resim,Oyunlar}',
 'Bir kağıttan adım adım kayık katlayın; her katlamayı önce siz gösterin. Kenarları üst üste getirip parmağıyla bastırmasını hatırlatın. Bitince kayığı süsleyebilir.'),
-- Kaba Motor Gelişimi
('Ayna hareketleri', 'Kaba Motor Gelişimi', 1, 1, 10, '{}', '{Oyunlar,Dans}',
 'Karşılıklı oturun ya da durun. Siz kolunuzu kaldırın, başınızı sallayın ya da omuz silkin; çocuğunuz aynısını yapsın. Sonra sırayı ona verin, siz onu taklit edin.'),
('Yavaş mı hızlı mı?', 'Kaba Motor Gelişimi', 2, 2, 10, '{}', '{Müzik,Dans}',
 '"Yavaş" dediğinizde kollarınızı ve gövdenizi çok yavaş, "hızlı" dediğinizde hızlı hareket ettirin. Çocuğunuz komuta göre hareket etsin. Arada "dur" diyerek donmayı da ekleyin.'),
('Emekleme yolu', 'Kaba Motor Gelişimi', 1, 0, 2, '{}', '{Oyunlar}',
 'Yere yastıklarla güvenli bir yol yapın. Yolun sonuna sevdiği bir oyuncağı koyun. Bebeğiniz emekleyerek ya da yürüyerek oyuncağa ulaşsın; yanında kalıp cesaretlendirin.'),
('Heykel ol', 'Kaba Motor Gelişimi', 1, 3, 8, '{}', '{Oyunlar,Dans}',
 'Birlikte serbestçe hareket edin. "Heykel!" dediğinizde ikiniz de olduğunuz yerde donun. Kim kıpırdamadan daha uzun kalacak, deneyin.'),
('Hayali ip atlama', 'Kaba Motor Gelişimi', 2, 6, 10, '{}', '{Spor}',
 'Elinizde ip varmış gibi kollarınızı çevirin ve iki ayakla zıplayın. On zıplamayla başlayın. Sonra tek ayakla ya da sayarak zıplamayı deneyin.'),
('Evde parkur', 'Kaba Motor Gelişimi', 3, 5, 10, '{}', '{Spor,Oyunlar}',
 'Yastıklarla bir parkur kurun: üzerinden atla, etrafından dolaş, altından geç. Çocuğunuz parkuru tamamlasın. Her turda bir engel ekleyin ya da sırayı değiştirin.'),
-- Sosyal ve Duygusal Gelişim
('Günün teşekkürü', 'Sosyal ve Duygusal Gelişim', 1, 2, 12, '{}', '{}',
 'Gün sonunda birlikte, o gün teşekkür etmek istediğiniz bir kişiyi düşünün. Neden teşekkür ettiğinizi söyleyin. Mümkünse o kişiye teşekkürünüzü birlikte iletin.'),
('Sırayla taklit', 'Sosyal ve Duygusal Gelişim', 2, 3, 10, '{}', '{Oyunlar}',
 'Sırayla bir hareket ya da yüz ifadesi yapın, diğeriniz taklit etsin. "Sıra sende" ve "sıra bende" demeyi alışkanlık yapın. Sırasını beklediğinde onu övün.'),
('Ayna yüzler', 'Sosyal ve Duygusal Gelişim', 1, 0, 2, '{}', '{}',
 'Bebeğinizle yüz yüze gelin. Gülümseyin, şaşırın, dilinizi çıkarın. Yüz ifadelerinizi taklit etmesini bekleyin ve onun ifadelerini siz de tekrarlayın.'),
('Paylaşma oyunu', 'Sosyal ve Duygusal Gelişim', 1, 2, 4, '{Oyuncaklar}', '{Oyunlar}',
 'İki oyuncak seçin, birini siz birini o alsın. Kısa bir süre oynayın, sonra "Değişelim mi?" diye sorun. Paylaştığında ne kadar güzel olduğunu söyleyin.'),
('Dükkancılık', 'Sosyal ve Duygusal Gelişim', 2, 4, 8, '{}', '{Oyunlar,Yemek}',
 'Evdeki eşyalarla küçük bir dükkan kurun. Biriniz satıcı, biriniz müşteri olsun. Selamlaşmayı, rica etmeyi ve teşekkür etmeyi oyunun içinde birlikte uygulayın.'),
('İyilik listesi', 'Sosyal ve Duygusal Gelişim', 2, 7, 12, '{}', '{}',
 'Bu hafta yapabileceğiniz üç küçük iyiliği birlikte belirleyin: komşuya selam, kardeşe yardım gibi. Her gün birini yapın. Hafta sonunda nasıl hissettiğinizi konuşun.'),
('Arkadaşa mektup', 'Sosyal ve Duygusal Gelişim', 3, 7, 12, '{"Boya kalemleri","Renkli kağıt"}', '{Resim,Kitaplar}',
 'Çocuğunuz bir arkadaşına ya da akrabasına kısa bir mektup yazsın ya da resim çizsin. Ona neden değer verdiğini anlatmasına yardım edin. Mektubu birlikte ulaştırın.'),
-- Öz Bakım Becerileri
('Vücudumu tanıyorum', 'Öz Bakım Becerileri', 1, 1, 6, '{}', '{}',
 'Vücudun bölümlerini sırayla söyleyin: burun, kulak, el, ayak. Çocuğunuz her birini göstersin. Sonra "Ellerimizi ne zaman yıkarız?" gibi kısa sorularla bakımla ilişkilendirin.'),
('Ayakkabını kendin çıkar', 'Öz Bakım Becerileri', 2, 2, 6, '{}', '{}',
 'Eve girince çocuğunuz ayakkabılarını kendisi çıkarıp yerine koysun. Önce cırt cırtı ya da bağcığı nasıl açacağını gösterin. Zorlanırsa yalnızca son adımı ona bırakın.'),
('Yüzünü sil', 'Öz Bakım Becerileri', 1, 0, 2, '{"El havlusu"}', '{}',
 'Yemekten sonra nemli bir havluyla bebeğinizin yüzünü ve ellerini silin; ne yaptığınızı söyleyin. Havluyu ona verip kendi yüzünü silmeyi denemesine izin verin.'),
('Kaşıkla kendin ye', 'Öz Bakım Becerileri', 1, 1, 3, '{Kaşık}', '{Yemek}',
 'Yoğurt gibi kaşıkla kolay yenen bir yemek seçin. Kaşığı tutmasına yardım edin, sonra kendisi denesin. Dökülmesi öğrenmenin parçasıdır; sabırla destekleyin.'),
('Çorabını giy', 'Öz Bakım Becerileri', 1, 2, 4, '{"Günlük kıyafetler"}', '{}',
 'Çorabı ağzı açık şekilde verin. Önce parmaklarını sokmasını, sonra topuğa kadar çekmesini gösterin. Bir çorabı siz, birini o giysin.'),
('Çantanı hazırla', 'Öz Bakım Becerileri', 2, 6, 10, '{}', '{}',
 'Akşamdan ertesi günün okul çantasını birlikte hazırlayın. Ders programına bakıp gerekenleri kendisi koysun. Bir kontrol listesi yapmak alışkanlık kazanmasını kolaylaştırır.'),
('Yatağını topla', 'Öz Bakım Becerileri', 2, 5, 10, '{}', '{}',
 'Sabah kalkınca yorganı düzeltip yastığı yerine koysun. Önce birlikte yapın, sonra kendisi denesin. Mükemmel olmasa da çabasını övün.'),
('Kendi sandviçini yap', 'Öz Bakım Becerileri', 3, 7, 12, '{"Kırılmaz tabak"}', '{Yemek}',
 'Ekmeği, peyniri ve domatesi hazırlayın. Çocuğunuz malzemeleri kendisi yerleştirip sandviçini yapsın. Bıçak gerekiyorsa o adımı siz yapın; sonunda tezgahı birlikte toplayın.')
ON CONFLICT (title) DO NOTHING;

-- The two material-free activities per domain that were judged suitable for every disability.
INSERT INTO activity_disabilities (activity_id, disability, adaptation_note)
SELECT a.id, d.disability, d.note
FROM activities a
CROSS JOIN (VALUES
  ('İşitme', 'Her adımı önce siz göstererek yapın; göz teması kurun.'),
  ('Görme', 'Her adımı sözle anlatın; dokunarak keşfetmesine fırsat verin.'),
  ('Fiziksel', 'Hareketleri rahatça yapabildiği biçime uyarlayın; oturarak da yapılabilir.'),
  ('Otizm', 'Adımları önceden anlatın; sakin bir ortamda, her seferinde aynı sırayla yapın.'),
  ('Dikkat eksikliği', 'Kısa tutun; her adımdan sonra övün, gerekirse mola verin.'),
  ('Öğrenme güçlüğü', 'Tek seferde tek adım verin; gerekirse birkaç gün tekrarlayın.'),
  ('Down sendromu', 'En kolay adımla başlayın; başardıkça bir adım ekleyin.'),
  ('Diğer', 'Çocuğunuzun ihtiyacına göre sadeleştirin; zorlanırsa durup başka bir zaman deneyin.')
) AS d(disability, note)
WHERE a.title IN (
  'Büyük mü küçük mü?', 'Dokun ve say',
  'Ne yapıyorum?', 'Bugünün en güzel anı',
  'Parmak selamlaşması', 'Havada harf çiz',
  'Ayna hareketleri', 'Yavaş mı hızlı mı?',
  'Günün teşekkürü', 'Sırayla taklit',
  'Vücudumu tanıyorum', 'Ayakkabını kendin çıkar'
)
ON CONFLICT (activity_id, disability) DO NOTHING;
