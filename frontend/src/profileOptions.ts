export const SCHOOLS = [
  { value: null, label: '🏠 Gitmiyor' },
  { value: 'anaokulu', label: '🧸 Anaokulu' },
  { value: 'ilkokul', label: '🎒 İlkokul' },
] as const;

export const ROLES = [
  { value: 'anne', label: '👩 Anne' },
  { value: 'baba', label: '👨 Baba' },
] as const;

export const GENDERS = [
  { value: 'kiz', label: '👧 Kız' },
  { value: 'erkek', label: '👦 Erkek' },
] as const;

// Keep in sync with DISABILITIES in backend/src/modules/children/schemas.js.
export const DISABILITIES = ['İşitme', 'Görme', 'Fiziksel', 'Otizm', 'Dikkat eksikliği', 'Öğrenme güçlüğü', 'Down sendromu', 'Diğer'];

// What the parent may add about a disability; suggestions use it. A disability not listed has no detail.
// Keep in sync with DISABILITY_DETAILS in backend/src/modules/children/schemas.js.
export const DISABILITY_DETAILS: Record<string, string[]> = {
  'İşitme': ['Hafif ya da orta düzey', 'İleri düzey'],
  'Görme': ['Az görüyor', 'Hiç görmüyor'],
  'Fiziksel': ['Kollarını ve ellerini kullanmakta zorlanıyor', 'Yürümekte zorlanıyor'],
  'Otizm': ['Konuşarak iletişim kuruyor', 'Az konuşuyor ya da hiç konuşmuyor'],
  'Dikkat eksikliği': ['Dikkatini toplamakta zorlanıyor', 'Yerinde duramıyor', 'İkisi birden'],
  'Öğrenme güçlüğü': ['Okuma (disleksi)', 'Yazma (disgrafi)', 'Matematik (diskalkuli)'],
};
