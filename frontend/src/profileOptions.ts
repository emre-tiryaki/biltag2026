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
