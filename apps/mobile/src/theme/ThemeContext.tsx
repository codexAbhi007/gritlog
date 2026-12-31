import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { markCloudSettingsDirty } from '../services/cloudSyncMeta';

export type AppearanceMode = 'system' | 'light' | 'dark';

export interface AccentSwatch {
  id: string;
  name: string;
  accent: string;
  lip: string;
  ink: string;
  soft: string;
}

/**
 * Curated 2-row horizontal swatch palette (Chalk & Iron Acid Volt is default).
 * Every accent carries a hand-tuned darker bevel lip (for 3D buttons) and readable ink color.
 */
export const ACCENT_SWATCHES: AccentSwatch[] = [
  // Row 1
  { id: 'volt', name: 'Acid Volt', accent: '#C8F135', lip: '#8EAD1D', ink: '#0B0C0B', soft: 'rgba(200,241,53,0.14)' },
  { id: 'emerald', name: 'Emerald', accent: '#34D399', lip: '#199668', ink: '#0B0C0B', soft: 'rgba(52,211,153,0.14)' },
  { id: 'mint', name: 'Mint', accent: '#2DD4BF', lip: '#1A9889', ink: '#0B0C0B', soft: 'rgba(45,212,191,0.14)' },
  { id: 'cyan', name: 'Cryo Cyan', accent: '#5CE1E6', lip: '#28A6AB', ink: '#0B0C0B', soft: 'rgba(92,225,230,0.14)' },
  { id: 'sky', name: 'Sky', accent: '#38BDF8', lip: '#0E87BE', ink: '#0B0C0B', soft: 'rgba(56,189,248,0.14)' },
  { id: 'blue', name: 'Electric Blue', accent: '#60A5FA', lip: '#2D6EC4', ink: '#0B0C0B', soft: 'rgba(96,165,250,0.14)' },
  { id: 'cobalt', name: 'Cobalt', accent: '#3B82F6', lip: '#1D56B3', ink: '#FFFFFF', soft: 'rgba(59,130,246,0.16)' },
  { id: 'indigo', name: 'Indigo', accent: '#818CF8', lip: '#4E58C2', ink: '#0B0C0B', soft: 'rgba(129,140,248,0.16)' },
  { id: 'violet', name: 'Violet', accent: '#A78BFA', lip: '#7255C7', ink: '#0B0C0B', soft: 'rgba(167,139,250,0.16)' },
  { id: 'orchid', name: 'Orchid', accent: '#E879F9', lip: '#AC42BA', ink: '#0B0C0B', soft: 'rgba(232,121,249,0.15)' },
  // Row 2
  { id: 'cream', name: 'Warm Sand', accent: '#FDE68A', lip: '#C5AD4B', ink: '#0B0C0B', soft: 'rgba(253,230,138,0.15)' },
  { id: 'amber', name: 'Amber Oats', accent: '#F7B955', lip: '#BE8425', ink: '#0B0C0B', soft: 'rgba(247,185,85,0.14)' },
  { id: 'orange', name: 'Solar Orange', accent: '#FB923C', lip: '#C25F14', ink: '#0B0C0B', soft: 'rgba(251,146,60,0.15)' },
  { id: 'burn', name: 'Signal Burn', accent: '#FF5A36', lip: '#BD3B1E', ink: '#0B0C0B', soft: 'rgba(255,90,54,0.15)' },
  { id: 'crimson', name: 'Crimson', accent: '#F43F5E', lip: '#B31C38', ink: '#FFFFFF', soft: 'rgba(244,63,94,0.16)' },
  { id: 'rose', name: 'Coral Berry', accent: '#FF7A8A', lip: '#C44556', ink: '#0B0C0B', soft: 'rgba(255,122,138,0.15)' },
  { id: 'pink', name: 'Blush', accent: '#F472B6', lip: '#BD3C80', ink: '#0B0C0B', soft: 'rgba(244,114,182,0.15)' },
  { id: 'lime', name: 'Neon Lime', accent: '#A3E635', lip: '#6DA615', ink: '#0B0C0B', soft: 'rgba(163,230,53,0.15)' },
  { id: 'sage', name: 'Titanium', accent: '#CBD5E1', lip: '#8998AA', ink: '#0B0C0B', soft: 'rgba(203,213,225,0.14)' },
  { id: 'bone', name: 'Gym Chalk', accent: '#F3F1EA', lip: '#B9B5A9', ink: '#0B0C0B', soft: 'rgba(243,241,234,0.14)' },
];

const THEME_STORAGE_KEY = '@gritlog/v0/theme';

export interface ThemePalette {
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  accentLip: string;
  accentInk: string;
  accentSoft: string;
  accentVolt: string;
  accentVoltLip: string;
  accentVoltInk: string;
  accentVoltSoft: string;
  surfaceLip: string;
  elevatedLip: string;
  signalBurn: string;
  signalBurnLip: string;
  signalBurnSoft: string;
  macroProtein: string;
  macroCarbs: string;
  macroFat: string;
  hydration: string;
  error: string;
  errorSoft: string;
  isDark: boolean;
}

interface ThemeContextValue {
  appearance: AppearanceMode;
  accentId: string;
  palette: ThemePalette;
  setAppearance: (mode: AppearanceMode) => void;
  setAccentId: (id: string) => void;
  reloadTheme: () => Promise<void>;
  resetTheme: () => void;
}

const DEFAULT_SWATCH = ACCENT_SWATCHES[0];

const DARK_BASE = {
  bgCanvas: '#0B0C0B',
  bgSurface: '#141614',
  bgElevated: '#1D201D',
  borderSubtle: '#262A26',
  borderStrong: '#393F39',
  inkPrimary: '#F3F1EA',
  inkSecondary: '#9FA49B',
  inkMuted: '#666B63',
  surfaceLip: '#050605',
  elevatedLip: '#111311',
  isDark: true,
};

const LIGHT_BASE = {
  bgCanvas: '#F4F2EC',
  bgSurface: '#FFFFFF',
  bgElevated: '#EAE7DF',
  borderSubtle: '#DDD9CE',
  borderStrong: '#C5C0B2',
  inkPrimary: '#111311',
  inkSecondary: '#555952',
  inkMuted: '#787C74',
  surfaceLip: '#CFCBC0',
  elevatedLip: '#D8D4C9',
  isDark: false,
};

const SEMANTIC = {
  signalBurn: '#FF5A36',
  signalBurnLip: '#BD3B1E',
  signalBurnSoft: 'rgba(255, 90, 54, 0.14)',
  macroProtein: '#5CE1E6',
  macroCarbs: '#F7B955',
  macroFat: '#FF7A8A',
  hydration: '#6EA8FE',
  error: '#FF6B57',
  errorSoft: 'rgba(255, 107, 87, 0.12)',
};

function buildPalette(resolvedDark: boolean, swatch: AccentSwatch): ThemePalette {
  const base = resolvedDark ? DARK_BASE : LIGHT_BASE;
  return {
    ...base,
    ...SEMANTIC,
    accent: swatch.accent,
    accentLip: swatch.lip,
    accentInk: swatch.ink,
    accentSoft: swatch.soft,
    accentVolt: swatch.accent,
    accentVoltLip: swatch.lip,
    accentVoltInk: swatch.ink,
    accentVoltSoft: swatch.soft,
  };
}

const ThemeContext = createContext<ThemeContextValue>({
  appearance: 'dark',
  accentId: DEFAULT_SWATCH.id,
  palette: buildPalette(true, DEFAULT_SWATCH),
  setAppearance: () => {},
  setAccentId: () => {},
  reloadTheme: async () => {},
  resetTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const osScheme = useColorScheme();
  const [appearance, setAppearanceState] = useState<AppearanceMode>('dark');
  const [accentId, setAccentIdState] = useState<string>('volt');

  const reloadTheme = useCallback(async () => {
    const raw = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { appearance?: AppearanceMode; accentId?: string };
      if (parsed.appearance === 'system' || parsed.appearance === 'light' || parsed.appearance === 'dark') {
        setAppearanceState(parsed.appearance);
      }
      if (parsed.accentId && ACCENT_SWATCHES.some((s) => s.id === parsed.accentId)) {
        setAccentIdState(parsed.accentId);
      }
    } catch {
      // Ignore malformed preference
    }
  }, []);

  useEffect(() => {
    void reloadTheme();
  }, [reloadTheme]);

  const persist = (nextAppearance: AppearanceMode, nextAccentId: string) => {
    void AsyncStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ appearance: nextAppearance, accentId: nextAccentId }),
    );
    void markCloudSettingsDirty();
  };

  const setAppearance = (mode: AppearanceMode) => {
    setAppearanceState(mode);
    persist(mode, accentId);
  };

  const setAccentId = (id: string) => {
    setAccentIdState(id);
    persist(appearance, id);
  };

  const resetTheme = () => {
    setAppearanceState('dark');
    setAccentIdState(DEFAULT_SWATCH.id);
    void AsyncStorage.removeItem(THEME_STORAGE_KEY);
  };

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedDark = appearance === 'system' ? osScheme !== 'light' : appearance === 'dark';
    const swatch = ACCENT_SWATCHES.find((s) => s.id === accentId) ?? DEFAULT_SWATCH;
    return {
      appearance,
      accentId: swatch.id,
      palette: buildPalette(resolvedDark, swatch),
      setAppearance,
      setAccentId,
      reloadTheme,
      resetTheme,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appearance, accentId, osScheme, reloadTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function useThemedStyles<T>(
  factory: (colors: ThemePalette) => T,
): T {
  const { palette } = useTheme();
  return useMemo(() => factory(palette), [palette, factory]);
}
