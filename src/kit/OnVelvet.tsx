import { ConfigProvider, theme as antdTheme } from 'antd';
import { useMemo, type ReactNode } from 'react';
import { palette } from '../theme/palette';

/**
 * antd components placed on a navy "velvet" hero (Panel tone="velvet") use dark tokens + gold, in light AND dark mode.
 *   <Panel tone="velvet"><OnVelvet><Steps …/><Input …/></OnVelvet></Panel>
 */
export function OnVelvet({ children }: { children: ReactNode }) {
  const theme = useMemo(() => ({
    algorithm: antdTheme.darkAlgorithm,
    cssVar: { key: 'pp-velvet' },
    token: {
      colorPrimary: palette.dark.gold, colorLink: palette.dark.gold, colorLinkHover: palette.dark.goldHover,
      colorText: '#F1ECE2', colorTextHeading: '#F1ECE2', colorTextSecondary: '#C9C2B4', colorTextTertiary: '#B4AD9F', colorTextDescription: '#B4AD9F',
      colorTextPlaceholder: '#A9A397', colorBgContainer: 'rgba(255,255,255,.06)', colorBgElevated: '#16224A', colorBorder: 'rgba(241,236,226,.22)', colorSplit: 'rgba(241,236,226,.14)',
    },
    components: {
      Button: { colorPrimary: palette.dark.gold, colorPrimaryHover: palette.dark.goldHover, colorPrimaryActive: palette.light.gold, primaryColor: palette.navy, colorTextLightSolid: palette.navy, primaryShadow: '0 12px 28px -12px rgba(216,182,110,.55)' },
      Steps: { colorPrimary: palette.dark.gold },
      Input: { activeBorderColor: palette.dark.gold, hoverBorderColor: palette.dark.goldHover, activeShadow: '0 0 0 3px rgba(216,182,110,.25)' },
      Progress: { defaultColor: palette.dark.gold, remainingColor: 'rgba(241,236,226,.14)' },
    },
  }), []);
  return <ConfigProvider theme={theme}>{children}</ConfigProvider>;
}
