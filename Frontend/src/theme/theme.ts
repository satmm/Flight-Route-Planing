import { alpha, createTheme } from '@mui/material/styles';
import { fonts, radii, ThemeMode, tokens } from './tokens';

declare module '@mui/material/styles' {
  interface TypeBackground {
    sunken: string;
  }
  interface Palette {
    border: { subtle: string; strong: string };
    lifr: string;
    highlight: string;
  }
  interface PaletteOptions {
    border?: { subtle: string; strong: string };
    lifr?: string;
    highlight?: string;
  }
  interface TypographyVariants {
    mono: React.CSSProperties;
    label: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    mono?: React.CSSProperties;
    label?: React.CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    mono: true;
    label: true;
  }
}

export function createAppTheme(mode: ThemeMode) {
  const t = tokens[mode];
  const isDark = mode === 'dark';
  const surfaceShadow = isDark ? 'none' : '0 1px 2px rgba(23, 25, 28, 0.04)';

  return createTheme({
    palette: {
      mode,
      background: { default: t.bg, paper: t.surface, sunken: t.surfaceSunken },
      primary: { main: t.primary, contrastText: '#FFFFFF' },
      secondary: { main: t.secondary },
      success: { main: t.success },
      warning: { main: t.warning },
      error: { main: t.danger },
      info: { main: t.info },
      text: { primary: t.text, secondary: t.textSecondary, disabled: t.textMuted },
      divider: t.border,
      border: { subtle: t.border, strong: t.borderStrong },
      lifr: t.lifr,
      highlight: t.highlight,
    },
    shape: { borderRadius: radii.md },
    typography: {
      fontFamily: fonts.body,
      h1: { fontWeight: 600, fontSize: '1.75rem', letterSpacing: '-0.015em', lineHeight: 1.2 },
      h2: { fontWeight: 600, fontSize: '1.25rem', letterSpacing: '-0.01em', lineHeight: 1.3 },
      h3: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.4 },
      h4: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.4 },
      body1: { fontSize: '0.9375rem', lineHeight: 1.55 },
      body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
      caption: { fontSize: '0.75rem', lineHeight: 1.4 },
      label: { fontFamily: fonts.body, fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1.4 },
      mono: { fontFamily: fonts.mono, fontWeight: 500, fontFeatureSettings: '"tnum", "zero"' },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
    },
    components: {
      MuiCssBaseline: { styleOverrides: { body: { backgroundColor: t.bg } } },
      MuiTypography: { defaultProps: { variantMapping: { mono: 'span', label: 'span' } } },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { backgroundImage: 'none', backgroundColor: t.surface, border: `1px solid ${t.border}`, borderRadius: radii.lg, boxShadow: surfaceShadow },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true, disableRipple: true },
        styleOverrides: {
          root: { borderRadius: radii.md, paddingInline: 16, minHeight: 36, transition: 'background-color 120ms ease, border-color 120ms ease' },
          containedPrimary: {
            backgroundColor: t.primary,
            '&:hover': { backgroundColor: alpha(t.primary, 0.88) },
            '&.Mui-disabled': { backgroundColor: alpha(t.text, 0.08), color: t.textMuted },
          },
          outlined: { borderColor: t.borderStrong, color: t.text, '&:hover': { borderColor: t.text, backgroundColor: 'transparent' } },
          text: { color: t.textSecondary, '&:hover': { color: t.text, backgroundColor: alpha(t.text, 0.04) } },
        },
      },
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: radii.md,
            color: t.textSecondary,
            '&:hover': { color: t.text, backgroundColor: alpha(t.text, 0.05) },
            '&:focus-visible': { outline: `2px solid ${t.primary}`, outlineOffset: 1 },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radii.md,
            backgroundColor: t.surface,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: t.borderStrong },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: t.textMuted },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: t.primary, borderWidth: 1.5 },
          },
        },
      },
      MuiInputLabel: { styleOverrides: { root: { color: t.textSecondary } } },
      MuiAutocomplete: {
        styleOverrides: {
          paper: { marginTop: 4, border: `1px solid ${t.borderStrong}`, boxShadow: isDark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 12px 32px rgba(23,25,28,0.12)' },
          listbox: { padding: 4 },
          option: { borderRadius: radii.sm, '&.Mui-focused': { backgroundColor: `${alpha(t.primary, 0.08)} !important` } },
        },
      },
      MuiMenu: { styleOverrides: { paper: { border: `1px solid ${t.borderStrong}`, marginTop: 4, boxShadow: isDark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 12px 32px rgba(23,25,28,0.12)' } } },
      MuiMenuItem: { styleOverrides: { root: { borderRadius: radii.sm, marginInline: 4, fontSize: '0.875rem' } } },
      MuiChip: { styleOverrides: { root: { borderRadius: radii.sm, fontWeight: 600, fontSize: '0.72rem', height: 24 } } },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 40, borderBottom: `1px solid ${t.border}` },
          indicator: { height: 2, backgroundColor: t.text },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { minHeight: 40, padding: '8px 14px', fontSize: '0.8125rem', minWidth: 0, color: t.textSecondary, '&.Mui-selected': { color: t.text } },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { backgroundColor: isDark ? '#2A2E35' : '#17191C', fontSize: '0.75rem', padding: '6px 9px', borderRadius: radii.sm, color: '#F4F3EF', fontWeight: 400 },
          arrow: { color: isDark ? '#2A2E35' : '#17191C' },
        },
      },
      MuiSkeleton: { styleOverrides: { root: { backgroundColor: alpha(t.text, 0.06), borderRadius: radii.md } } },
      MuiLinearProgress: { styleOverrides: { root: { borderRadius: 2, height: 4, backgroundColor: alpha(t.text, 0.08) } } },
      MuiDivider: { styleOverrides: { root: { borderColor: t.border } } },
      MuiAlert: { styleOverrides: { root: { borderRadius: radii.md } } },
    },
  });
}
