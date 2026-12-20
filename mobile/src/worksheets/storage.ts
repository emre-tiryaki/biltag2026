import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SavedWorksheet } from '../shared';

// Kept only on this device, like the web keeps them in the browser: the server stores no worksheets.
const STORAGE_KEY = 'minikadim.worksheets';

export async function loadWorksheets(): Promise<SavedWorksheet[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Returns false when the device refuses to store (full storage).
export async function storeWorksheets(list: SavedWorksheet[]) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
