/**
 * Shared visual language for the household sandwich shell.
 * Screens should import from here instead of inventing parallel hex palettes.
 */

export const colors = {
  brand: '#0f3d3e',
  brandMuted: '#1d5c5e',
  brandSoft: '#e7f1f1',
  ink: '#0f3d3e',
  inkSecondary: '#355556',
  inkMuted: '#5a7374',
  canvas: '#f4f7f5',
  surface: '#ffffff',
  surfaceTint: '#eef4f4',
  border: '#d5e2e2',
  borderStrong: '#c5d4d4',
  danger: '#8a4b12',
  dangerSoft: '#f6ebe0',
  emergency: '#111111',
  onBrand: '#f4f7f5',
  onEmergency: '#f4f7f5',
  chipIdle: '#eef4f4',
  chipActive: '#0f3d3e',
  priorityHigh: '#8a4b12',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  screen: 20,
} as const;

export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
  pill: 999,
} as const;

export const type = {
  kicker: {
    fontSize: 12,
    fontWeight: '700' as const,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
    color: colors.inkMuted,
  },
  title: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkSecondary,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  meta: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: colors.ink,
  },
} as const;

export const shadow = {
  /** Subtle lift for interactive cards — keep flat by default. */
  none: {},
} as const;
