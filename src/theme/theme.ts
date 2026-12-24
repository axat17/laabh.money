// The ONE place PerkPilot's look lives: an MUI theme (light + dark). Components are stock MUI; pages add only spacing/layout via sx.
// Brand: warm-neutral surfaces, near-black ink, one blue accent (fills #2563EB, small text #1D4ED8), green = money earned, amber = deadlines, red = errors. Flat: no gradients, no glow.
import { createTheme } from '@mui/material/styles';

export const FONT = '"Figtree", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Plain hex values (also read by the contrast unit test). */
export const palettes = {
  light: {
    primary: { main: '#2563EB', dark: '#1D4ED8', contrastText: '#FFFFFF' },
    success: { main: '#15703A', contrastText: '#FFFFFF' },
    warning: { main: '#8A4B00', contrastText: '#FFFFFF' },
    error: { main: '#B42318', contrastText: '#FFFFFF' },
    info: { main: '#1D4ED8', contrastText: '#FFFFFF' },
    background: { default: '#F6F6F4', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#596273' },
    divider: '#E3E3DF',
    input: '#868B95',
  },
  dark: {
    primary: { main: '#60A5FA', dark: '#7DB4FB', contrastText: '#0B0B0C' },
    success: { main: '#5FCB8A', contrastText: '#0B0B0C' },
    warning: { main: '#F2B65C', contrastText: '#0B0B0C' },
    error: { main: '#F87171', contrastText: '#0B0B0C' },
    info: { main: '#7DB4FB', contrastText: '#0B0B0C' },
    background: { default: '#0B0B0C', paper: '#141414' },
    text: { primary: '#F4F4F5', secondary: '#A1A1AA' },
    divider: '#2A2A2D',
    input: '#787882',
  },
} as const;

const { input: _li, ...light } = palettes.light;
const { input: _di, ...dark } = palettes.dark;

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data' },
  colorSchemes: { light: { palette: light }, dark: { palette: dark } },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: FONT,
    fontSize: 14,
    h1: { fontSize: '1.75rem', lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.01em' },
    h2: { fontSize: '1.25rem', lineHeight: 1.3, fontWeight: 600 },
    h3: { fontSize: '1.0625rem', lineHeight: 1.35, fontWeight: 600 },
    h4: { fontSize: '1rem', lineHeight: 1.4, fontWeight: 600 },
    body1: { fontSize: '1rem', lineHeight: 1.55 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { ':focus-visible': { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: '2px' }, '.MuiButtonBase-root:focus-visible, a:focus-visible, button:focus-visible, [tabindex]:focus-visible': { outline: '2px solid var(--mui-palette-primary-main) !important', outlineOffset: '2px' }, '[tabindex="-1"]:focus-visible': { outline: 'none !important' }, '@media print': { 'header, nav, .MuiDrawer-root, .no-print, .toast, .skip': { display: 'none !important' }, body: { background: '#fff', color: '#000' } } } },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: { defaultProps: { variant: 'outlined' } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiAppBar: { defaultProps: { color: 'inherit', elevation: 0 }, styleOverrides: { root: ({ theme: t }) => ({ borderBottom: `1px solid ${(t.vars || t).palette.divider}` }) } },
    MuiLink: { defaultProps: { color: 'primary.dark' } },
    MuiTextField: { defaultProps: { size: 'medium', fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { notchedOutline: ({ theme: t }) => ({ borderColor: t.palette.mode === 'dark' ? palettes.dark.input : palettes.light.input }) } },
    MuiBottomNavigationAction: { styleOverrides: { root: { minWidth: 0, paddingInline: 4 }, label: { whiteSpace: 'nowrap', fontSize: '0.75rem', '&.Mui-selected': { fontSize: '0.75rem', fontWeight: 600 } } } }, // the picked tab keeps its size, so nothing jumps or wraps
    MuiCardHeader: { defaultProps: { slotProps: { subheader: { variant: 'body2' } } } },
    MuiListSubheader: { styleOverrides: { root: { lineHeight: '36px', fontWeight: 600 } } },
  },
});
