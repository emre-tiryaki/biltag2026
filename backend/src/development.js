const ACTIVITIES = [
  {
    goal: 'Bilişsel Gelişim',
    title: 'Düşünme oyunu',
    underThree: 'Tanıdık büyük bir oyuncağı gösterin. Çocuğunuz oyuncağa bakınca ya da uzanınca aynı oyunu tekrarlayın.',
    younger: 'Birkaç büyük oyuncağı renklerine göre birlikte ayırın.',
    older: 'Oyuncakları önce renklerine, sonra şekillerine göre ayırın. Çocuğunuzdan grupları nasıl oluşturduğunu anlatmasını isteyin.',
    schoolAge: 'Birlikte basit bir örüntü oluşturun. Çocuğunuz sonraki öğeyi tahmin edip kendi örüntüsünü hazırlasın.',
    teen: 'Günlük bir soruna iki çözüm bulun. Çocuğunuz çözümleri gereken süre ve malzemelere göre karşılaştırıp birini seçsin.',
  },
  {
    goal: 'Dil Gelişimi',
    title: 'Anlatma ve dinleme',
    underThree: 'Bir resimli kitaba birlikte bakın. Çocuğunuzun baktığı resmi adlandırın ve sesine ya da işaretine karşılık verin.',
    younger: 'Bir resimli kitabı birlikte açın. Çocuğunuzun gösterdiği kişileri ve nesneleri sırayla adlandırın.',
    older: 'Bir resimli kitaba bakın. Çocuğunuzdan resimde neler olduğunu ve sonra ne olabileceğini anlatmasını isteyin.',
    schoolAge: 'Kısa bir öyküyü okuyun. Çocuğunuz başlangıcı, ortayı ve sonu kendi sözleriyle anlatsın.',
    teen: 'Çocuğunuz ilgi duyduğu bir metni ya da videoyu seçsin. Ana fikri kendi sözleriyle anlatıp bir örnekle açıklasın.',
  },
  {
    goal: 'İnce Motor Gelişimi',
    title: 'El becerileri',
    underThree: 'Bir oyun bezini elinizde tutup yavaşça uzatın. Çocuğunuz hazırsa beze dokunsun, tutsun ya da bıraksın.',
    younger: 'Kâğıdı birlikte buruşturup büyük toplar yapın. Sonra topları açıp kâğıdı ellerinizle düzeltin.',
    older: 'Kâğıdı katlayıp açın. Kat izlerini takip ederek büyük şekiller çizin ve içlerini boyayın.',
    schoolAge: 'Kâğıttan basit bir zarf katlayın. Çocuğunuz katları hizalayıp üzerine bir desen çizsin.',
    teen: 'Çocuğunuz ölçülerini kendisi belirleyerek kâğıttan küçük bir düzenleyici tasarlasın, çizsin ve katlasın.',
  },
  {
    goal: 'Kaba Motor Gelişimi',
    title: 'Hareket ve denge',
    underThree: 'Çocuğunuzun rahat ettiği bir konumda yanına oturun. Büyük bir oyuncağı sağa sola hareket ettirip bakışını ya da hareketini takip edin.',
    younger: 'Kaymayan bir zeminde hayalî düz bir çizgi üzerinde yan yana yürüyün.',
    older: 'Kaymayan bir zeminde hayalî bir zikzak yolu çizin. Dönüşlerde durup yön değiştirerek yolu takip edin.',
    schoolAge: 'Düz bir alanda hayalî bir yol belirleyin. Çocuğunuz yolu yan adımlar ve kısa duraklarla tamamlasın.',
    teen: 'Çocuğunuz kendine uygun bir hareket dizisi seçsin. Rahat bir tempoda uygulayıp dönüş ve durakları kendi belirlesin.',
  },
  {
    goal: 'Sosyal ve Duygusal Gelişim',
    title: 'Duyguları paylaşma',
    underThree: 'Çocuğunuzla yüz yüze oturup mimiklerini taklit edin. Tepkisini bekleyin ve oyun istediği sürece sırayla devam edin.',
    younger: 'Mutlu, üzgün ve şaşkın yüzleri sırayla canlandırın. Her duyguya bir isim verin.',
    older: 'Sırayla kısa bir olay anlatıp karakterin ne hissettiğini canlandırın. Karaktere neyin iyi gelebileceğini konuşun.',
    schoolAge: 'Bir hikâyedeki anlaşmazlığı konuşun. Her karakterin ne hissettiğini ve birlikte nasıl çözüm bulabileceklerini düşünün.',
    teen: 'Çocuğunuz günlük bir anlaşmazlık örneği seçsin. Tarafların bakış açılarını ve duygularını açıkça dile getirecek bir cümle geliştirin.',
  },
  {
    goal: 'Öz Bakım Becerileri',
    title: 'Kişisel bakım',
    underThree: 'El temizliği sırasında yaptığınız bir adımı söyleyin. Çocuğunuz hazırsa havluyu tutmak gibi bir adıma katılsın.',
    younger: 'Ellerinizi yan yana yıkayıp ıslatma, sabunlama, durulama ve kurulama adımlarını birlikte söyleyin.',
    older: 'Çocuğunuzdan el yıkama adımlarını sıralamasını ve size göstermesini isteyin. Gerektiğinde hatırlatın.',
    schoolAge: 'Çocuğunuz el yıkama adımlarını gösteren kısa bir görsel sıra hazırlayıp uygun bir yere yerleştirsin.',
    teen: 'Çocuğunuz günlük kişisel bakım rutinini gözden geçirsin. Hatırlamak istediği bir adım için kendi planını oluştursun.',
  },
];

export const DEVELOPMENT_GOALS = ACTIVITIES.map(({ goal }) => goal);
export const developmentDate = (date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

export function childAge(birthDate, date) {
  return Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4))
    - Number(date.slice(5) < birthDate.slice(5));
}

export function evaluateDevelopment(answers) {
  const scores = {};
  const recommendations = {};
  DEVELOPMENT_GOALS.forEach((goal, index) => {
    const first = answers[index];
    const second = answers[index + DEVELOPMENT_GOALS.length];
    if (first === null || second === null) {
      scores[goal] = null;
      recommendations[goal] = first === 2 || second === 2 ? 'provisional' : 'observe';
      return;
    }
    const score = first + second;
    scores[goal] = score;
    if (score >= 3) recommendations[goal] = 'priority';
    else if (score === 2) recommendations[goal] = 'recommended';
  });
  return { answers, scores, recommendations };
}

export function activityProgram(age, developmentGoals) {
  let ageGroup = 'teen';
  if (age < 3) ageGroup = 'underThree';
  else if (age <= 4) ageGroup = 'younger';
  else if (age <= 6) ageGroup = 'older';
  else if (age <= 11) ageGroup = 'schoolAge';

  const activities = developmentGoals.length
    ? ACTIVITIES.filter(({ goal }) => developmentGoals.includes(goal))
    : ACTIVITIES;
  return activities.map((activity) => ({
    goal: activity.goal, title: activity.title, instructions: activity[ageGroup],
  }));
}

export function childProfile(child, date) {
  const age = childAge(child.birth_date, date);
  const developmentGoals = child.development_goals;
  return {
    id: child.id,
    name: child.name,
    age,
    assessmentCompleted: child.assessment_completed,
    developmentGoals,
    program: activityProgram(age, developmentGoals),
  };
}
