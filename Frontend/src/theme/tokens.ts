export type ThemeMode = 'light' | 'dark';

/**
 * Design tokens. A restrained, instrument-panel palette: paper-white surfaces,
 * hairline rules, one ink-blue accent and aviation-standard status colours.
 * MUI consumes these through `createAppTheme`; plain CSS (Leaflet markers)
 * reads the mirrored CSS variables in styles/global.css.
 */
export const tokens = {
  light: {
    bg: '#F4F3EF',
    surface: '#FFFFFF',
    surfaceSunken: '#F9F8F5',
    border: '#E2E0D8',
    borderStrong: '#CCC9BE',
    text: '#17191C',
    textSecondary: '#5C6169',
    textMuted: '#8D9199',
    primary: '#1F45C4',
    secondary: '#0E7490',
    success: '#15803D',
    warning: '#B45309',
    danger: '#B91C1C',
    info: '#1D63B8',
    lifr: '#A21CAF',
    highlight: '#C2410C',
  },
  dark: {
    bg: '#0E1013',
    surface: '#15181C',
    surfaceSunken: '#111317',
    border: '#252930',
    borderStrong: '#363B44',
    text: '#E7E5E0',
    textSecondary: '#9BA1A9',
    textMuted: '#686E77',
    primary: '#7896FF',
    secondary: '#38B2C9',
    success: '#4ADE80',
    warning: '#F5A524',
    danger: '#F87171',
    info: '#60A5FA',
    lifr: '#E879F9',
    highlight: '#FB923C',
  },
} as const;

export const fonts = {
  body: '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace',
} as const;

export const radii = { sm: 4, md: 6, lg: 8 } as const;
