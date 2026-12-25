export const colors = {
  bgCanvas: '#0B0C0B',
  bgSurface: '#141614',
  bgElevated: '#1D201D',
  borderSubtle: '#262A26',
  borderStrong: '#393F39',
  inkPrimary: '#F3F1EA',
  inkSecondary: '#9FA49B',
  inkMuted: '#666B63',
  accentVolt: '#C8F135',
  accentVoltInk: '#0B0C0B',
  accentVoltSoft: 'rgba(200, 241, 53, 0.12)',
  signalBurn: '#FF5A36',
  macroProtein: '#5CE1E6',
  macroCarbs: '#F7B955',
  macroFat: '#FF7A8A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 9999,
} as const;

export const springPresets = {
  snap: { mass: 0.6, stiffness: 460, damping: 32, useNativeDriver: true },
  lock: { mass: 0.85, stiffness: 320, damping: 28, useNativeDriver: true },
  drop: { mass: 1.0, stiffness: 260, damping: 26, useNativeDriver: true },
} as const;
