// PerkPilot brand v2 "Harbor Teal & Copper" (docs/BRAND-V2.md). The only place brand hex values live (plus public/ assets).
export type Mode = 'light' | 'dark';
export const palette = {
  light: {
    primary: '#0F3D3E', primaryHover: '#16595A', primaryActive: '#0B2F30', onPrimary: '#FFFFFF',
    copper: '#C27A2C', copperText: '#9A5C17', copperSoft: '#F6E7CF',
    bg: '#FAF6EE', sand: '#F2EBDD', surface: '#FFFFFF', border: '#E6DDCB', borderSoft: '#EFE8D8',
    green: '#1F8A5B', greenText: '#176B47', greenSoft: '#E3F1E9', text: '#14201F', muted: '#5E6B68',
    warning: '#B7791F', warningText: '#8A5A12', warningSoft: '#FBF1DC', error: '#B42318',
    panel: '#0F3D3E', onPanel: '#FAF6EE', onPanelMuted: '#CFE0DC', panelCopper: '#E09A4A',
  },
  dark: {
    primary: '#3FA9A0', primaryHover: '#5BBDB4', primaryActive: '#2F8F87', onPrimary: '#08201F',
    copper: '#E09A4A', copperText: '#E09A4A', copperSoft: '#3A2A14',
    bg: '#0A1B1C', sand: '#17302F', surface: '#112728', border: '#234241', borderSoft: '#1B3534',
    green: '#3DBE88', greenText: '#3DBE88', greenSoft: '#12332A', text: '#F4EFE4', muted: '#A9B8B3',
    warning: '#E0A84A', warningText: '#EEC27A', warningSoft: '#33290F', error: '#F0766B',
    panel: '#12383A', onPanel: '#FAF6EE', onPanelMuted: '#C3D6D2', panelCopper: '#E09A4A',
  },
} as const;
export const FONT_SANS = "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const FONT_SERIF = "'Source Serif 4', Georgia, 'Times New Roman', serif";
