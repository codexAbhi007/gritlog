export const colors = {
  // Chalk & Iron palette (locked — do not change)
  bgCanvas: '#0B0C0B',
  bgSurface: '#141614',
  bgElevated: '#1D201D',
  borderSubtle: '#262A26',
  borderStrong: '#393F39',
  inkPrimary: '#F3F1EA',
  inkSecondary: '#9FA49B',
  inkMuted: '#666B63',
  accentVolt: '#C8F135',
  accentVoltLip: '#8EAD1D', // Darker bottom bevel for Duolingo-style 3D button press
  accentVoltInk: '#0B0C0B',
  accentVoltSoft: 'rgba(200, 241, 53, 0.12)',
  surfaceLip: '#050605',
  elevatedLip: '#111311',
  signalBurn: '#FF5A36',
  signalBurnLip: '#BD3B1E',
  signalBurnSoft: 'rgba(255, 90, 54, 0.14)',
  macroProtein: '#5CE1E6',
  macroCarbs: '#F7B955',
  macroFat: '#FF7A8A',
  hydration: '#6EA8FE',
  error: '#FF6B57',
  errorSoft: 'rgba(255, 107, 87, 0.12)',
} as const;

export const fonts = {
  displayBold: 'SpaceGrotesk_700Bold',
  displaySemiBold: 'SpaceGrotesk_600SemiBold',
  bodyRegular: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
  bodyExtraBold: 'PlusJakartaSans_800ExtraBold',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 9999,
} as const;

export const springConfigs = {
  snap: { mass: 0.55, stiffness: 520, damping: 30 },
  punch: { mass: 0.75, stiffness: 360, damping: 24 },
  glide: { mass: 0.9, stiffness: 280, damping: 26 },
  soft: { mass: 1.0, stiffness: 220, damping: 26 },
} as const;
