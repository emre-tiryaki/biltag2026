import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

// Same tokens as frontend/src/duo.css, light and dark.
const base = {
  green: '#58cc02', greenShadow: '#58a700', greenLight: '#89e219',
  blue: '#1cb0f6', blueShadow: '#1899d6', blueLight: '#84d8ff',
  red: '#ff4b4b', redShadow: '#ea2b2b',
  orange: '#ff9600', orangeShadow: '#cd7900',
  gold: '#ffc800', goldShadow: '#e5a400',
  purple: '#ce82ff', purpleShadow: '#a568cc',
  onColor: '#ffffff',
};

const light = {
  ...base,
  text: '#4b4b4b', textMuted: '#777777', disabled: '#afafaf', border: '#e5e5e5', surface: '#f7f7f7', bg: '#ffffff',
  greenBg: '#d7ffb8', blueBg: '#ddf4ff', redBg: '#ffdfe0', blueDark: '#2b70c9',
  greenInk: '#58a700', redInk: '#ea2b2b', blueInk: '#1899d6',
};

const dark: typeof light = {
  ...base,
  text: '#f1f7fb', textMuted: '#afc0c9', disabled: '#6f8590', border: '#37464f', surface: '#202f36', bg: '#131f24',
  greenBg: '#233a1a', blueBg: '#17394a', redBg: '#40232a', blueDark: '#4ba3e8',
  greenInk: '#89e219', redInk: '#ff9b9b', blueInk: '#84d8ff',
};

export type Colors = typeof light;
export type ThemeName = 'light' | 'dark';

export const radius = { md: 16, sm: 12, pill: 999 };
export const LIP = 4;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const fonts = {
  600: 'Nunito_600SemiBold',
  700: 'Nunito_700Bold',
  800: 'Nunito_800ExtraBold',
  900: 'Nunito_900Black',
} as const;

const STORAGE_KEY = 'theme';

type ThemeValue = { name: ThemeName; colors: Colors; toggle: () => void };
const ThemeContext = createContext<ThemeValue | null>(null);

// Saved choice wins; first launch follows the OS, as on the web.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [saved, setSaved] = useState<ThemeName | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => { if (value === 'light' || value === 'dark') setSaved(value); })
      .catch(() => { /* the OS theme is used when storage is unavailable */ });
  }, []);

  const name: ThemeName = saved ?? (system === 'dark' ? 'dark' : 'light');
  const value = useMemo<ThemeValue>(() => ({
    name,
    colors: name === 'dark' ? dark : light,
    toggle: () => {
      const next = name === 'dark' ? 'light' : 'dark';
      setSaved(next);
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => { /* still applied for this session */ });
    },
  }), [name]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme needs ThemeProvider');
  return theme;
}
