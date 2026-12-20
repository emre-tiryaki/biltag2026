import type { apiRequest } from '../api';

// Shapes as returned by POST /api/children/:id/worksheets (backend/src/modules/worksheets/generator.js).
export type Worksheet = {
  kind: 'nokta-birlestir' | 'labirent';
  title: string;
  note: string;
  dots?: [number, number][];
  maze?: { size: number; walls: [number, number, number, number][]; start: string; end: string };
};
export type SavedWorksheet = { id: string; childId: number; activityId: number; difficulty: number; sheet: Worksheet; createdAt: string };

// Kept only in this browser: the server stores no worksheets.
const STORAGE_KEY = 'minikadim.worksheets';
export const MAX_SAVED = 50;
export const KIND_LABELS = { 'nokta-birlestir': 'Noktaları birleştir', labirent: 'Labirent' };

// Newest first; an entry with the same id is replaced; the oldest beyond MAX_SAVED are dropped.
export const withSaved = (list: SavedWorksheet[], entry: SavedWorksheet) =>
  [entry, ...list.filter((e) => e.id !== entry.id)].slice(0, MAX_SAVED);

export function loadWorksheets(): SavedWorksheet[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Returns false when the browser refuses to store (private mode, full storage).
export function storeWorksheets(list: SavedWorksheet[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// A new worksheet, or the message to show when it could not be made.
export async function requestWorksheet(request: typeof apiRequest, childId: number, activityId: number, difficulty: number) {
  const response = await request(`/api/children/${childId}/worksheets`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activityId, difficulty }),
  }).catch(() => undefined);
  if (response?.status === 429) return 'Kısa sürede çok kağıt hazırlandı. Bir dakika sonra tekrar dener misin?';
  if (!response?.ok) return 'Kağıt hazırlanamadı. Birazdan tekrar dener misin?';
  return (await response.json()) as Worksheet;
}
