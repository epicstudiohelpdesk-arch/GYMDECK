/**
 * GymDeck Member Mobile — Light-Themed Hybrid Visual Design System
 * Built directly from the signature reference UI:
 * Crisp Light Pearl Canvas (#F6F7FA) + Pure White Cards (#FFFFFF) +
 * Electric Volt-Lime (#D5EC60 -> #C1DB42) Hero Panels + Soft Lavender (#C7B8FA -> #E1D8FD) Plan Cards.
 *
 * NOTE: Kept completely independent of `tokens.ts` (`useTheme()`) so Splash Screen,
 * Auth screens, and Onboarding screens remain 100% untouched.
 */

export const M_COLORS = {
  // Crisp Light Command Shell
  bg: '#F6F7FA',
  bgDeep: '#ECEEF4',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F3F7',
  surfaceMuted: '#E6E9F0',
  border: '#E5E8F0',
  borderLight: 'rgba(17, 19, 24, 0.08)',

  // Typography on Light
  text: '#111318',
  textSecondary: '#646A78',
  textMuted: '#8B92A1',
  darkInk: '#111318',

  // Signature Reference Accents — Volt-Lime & Soft Lavender
  lime: '#D5EC60',
  limeStart: '#E2F56B',
  limeEnd: '#C1DB42',
  limeSoft: '#EFF8BD',
  limeInk: '#3E5206',

  lavender: '#C7B8FA',
  lavenderEnd: '#E1D8FD',
  lavenderPink: '#EDD4FB',
  lavenderPinkEnd: '#E1BDF8',
  lavenderSoft: '#EFEAFF',
  lavenderMuted: 'rgba(167, 147, 245, 0.16)',
  lavenderInk: '#5B45B8',
  lavenderActive: '#A793F5',

  // Secondary Tactile Accents (Body Analytics & Shop Compatibility)
  bone: '#F3EFEA',
  boneSoft: '#FAF8F5',
  boneDeep: '#E6DFD8',
  boneBorder: '#DDD5CC',
  boneInk: '#1A1918',
  boneMuted: '#6E6560',
  coral: '#F4511E',
  coralHot: '#E55338',
  coralSoft: 'rgba(244, 81, 30, 0.12)',
  mint: '#4CD463',
  mintDeep: '#15803D',
  mintSoft: 'rgba(76, 212, 99, 0.16)',

  // Crisp Product & Sheet Surfaces
  white: '#FFFFFF',
  offWhite: '#F4F5F8',

  // Semantic Status (tuned for Light Theme WCAG AA contrast)
  success: '#16A34A',
  successBg: 'rgba(22, 163, 74, 0.12)',
  warning: '#D97706',
  warningBg: 'rgba(217, 119, 6, 0.12)',
  error: '#DC2626',
  errorBg: 'rgba(220, 38, 38, 0.10)',
} as const;

export const M_RADII = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 28,
  pill: 999,
} as const;

export const M_FONT = {
  tabular: {
    fontVariant: ['tabular-nums'] as const,
  },
} as const;

export const M_SHADOW = {
  card: {
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },
  dock: {
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
} as const;
