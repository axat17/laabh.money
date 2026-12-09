// PerkPilot brand v3 "White, Blue & Burgundy" (docs/BRAND-V2.md). The only place brand hex values live (plus public/ assets).
// Blue = every tap target. Burgundy = brand + the one answer panel. Yellow = a spark. Green = money earned only.
export type Mode = 'light' | 'dark';
export const palette = {
  light: {
    primary: '#0071E3', primaryHover: '#0077ED', primaryActive: '#006EDB', onPrimary: '#FFFFFF', link: '#0066CC', linkHover: '#0058B0', primarySoft: '#EAF3FF', primarySoftHover: '#D9EAFF', infoBorder: '#B8D8FA',
    burgundy: '#7B1E3A', burgundyDeep: '#5E1630', brandText: '#7B1E3A',
    yellow: '#FFC83D', yellowText: '#6B4E00', yellowSoft: '#FFF3CC',
    bg: '#FFFFFF', cloud: '#F5F5F7', surface: '#FFFFFF', border: '#D2D2D7', borderSoft: '#E8E8ED',
    green: '#248A3D', greenText: '#1E7A34', greenSoft: '#E6F4EA', text: '#1D1D1F', muted: '#6E6E73', placeholder: '#6E6E73',
    warning: '#C93400', warningText: '#B02E00', warningSoft: '#FFF1E8', error: '#D70015',
    panel: '#7B1E3A', onPanel: '#FFFFFF', onPanelMuted: '#F4DCE3', panelAccent: '#FFD60A',
  },
  dark: {
    primary: '#2997FF', primaryHover: '#4DA9FF', primaryActive: '#0A84E8', onPrimary: '#00152E', link: '#2997FF', linkHover: '#4DA9FF', primarySoft: '#0B2A4A', primarySoftHover: '#103A66', infoBorder: '#1E5A9A',
    burgundy: '#E0607F', burgundyDeep: '#5A1A2D', brandText: '#E0607F',
    yellow: '#FFD60A', yellowText: '#FFD60A', yellowSoft: '#3A3000',
    bg: '#000000', cloud: '#1C1C1E', surface: '#1C1C1E', border: '#38383A', borderSoft: '#2C2C2E',
    green: '#30D158', greenText: '#30D158', greenSoft: '#0F2E18', text: '#F5F5F7', muted: '#98989D', placeholder: '#98989D',
    warning: '#FF9F0A', warningText: '#FF9F0A', warningSoft: '#33220A', error: '#FF453A',
    panel: '#5A1A2D', onPanel: '#FFE9EF', onPanelMuted: '#EDC9D3', panelAccent: '#FFD60A',
  },
} as const;
export const FONT_SANS = "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const FONT_SERIF = "'Source Serif 4', Georgia, 'Times New Roman', serif";
