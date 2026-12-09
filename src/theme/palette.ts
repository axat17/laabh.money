// PerkPilot brand palette (docs/BRAND.md). Mirrors the CSS variables in src/styles/tokens.css — keep both in step.
// Every text pair here meets WCAG AA (4.5:1) on its surface; gold is never used for small text on light surfaces.
export const palette = {
  light: {
    bg: '#FAF8F3', surface: '#FFFFFF', surface2: '#F4F0E8', border: '#E3DCCD', borderSoft: '#EEE8DC',
    text: '#0B1426', text2: '#475569', text3: '#5B6577', placeholder: '#6B7280',
    primary: '#0B1426', link: '#7A5A1E', linkHover: '#5E4413',
    gold: '#C9A45C', goldHover: '#B8913F', goldActive: '#A9853D', goldSoft: '#F5EBD7', onGold: '#0B1426',
    success: '#0F7B5F', warning: '#B7791F', warningText: '#8A5A12', danger: '#B42318', info: '#1D4ED8',
    focus: '#8A6A2B',
  },
  dark: {
    bg: '#070D1A', surface: '#0F1830', surface2: '#142042', border: '#2A3858', borderSoft: '#1E2A48',
    text: '#F1ECE2', text2: '#BDB6A8', text3: '#A39D90', placeholder: '#9A958A',
    primary: '#D8B66E', link: '#D8B66E', linkHover: '#E3C688',
    gold: '#D8B66E', goldHover: '#E3C688', goldActive: '#C9A45C', goldSoft: '#2A2416', onGold: '#0B1426',
    success: '#45C29B', warning: '#E0A84A', warningText: '#EEC27A', danger: '#F0766B', info: '#7AA2F7',
    focus: '#E3C688',
  },
  navy: '#0B1426', midnight: '#111C33', ivory: '#FAF8F3',
} as const;

export type Mode = 'light' | 'dark';
export const FONT_SANS = "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const FONT_SERIF = "'Fraunces Variable', 'Iowan Old Style', Georgia, 'Times New Roman', serif";
