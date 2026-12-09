// Stock Ant Design, themed ONLY through ConfigProvider tokens (docs/BRAND-V2.md). Default density: 14px text, 32px controls, radius 6/8.
import { theme as antdTheme, type ThemeConfig } from 'antd';
import type { MapToken } from 'antd/es/theme/interface';
import { FONT_SANS, palette, type Mode } from './palette';

/** antd re-derives seed colours (primary, link) inside the dark algorithm; this extra algorithm pins them back to the exact brand hex. */
export const pinColors = (pins: Record<string, string>): NonNullable<ThemeConfig['algorithm']> & ((s: unknown, m?: MapToken) => MapToken) => (_seed: unknown, map?: MapToken) => ({ ...(map as MapToken), ...pins });

export function buildTheme(mode: Mode, reducedMotion = false): ThemeConfig {
  const p = palette[mode];
  const dark = mode === 'dark';
  return {
    algorithm: [dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm, pinColors({ colorPrimary: p.primary, colorLink: p.link, colorPrimaryText: p.link, colorPrimaryTextHover: p.linkHover, colorPrimaryTextActive: p.primaryActive, colorPrimaryBorder: p.infoBorder, colorSuccess: p.greenText, colorWarning: p.warningText, colorError: p.error, colorInfo: p.primary })],
    cssVar: { key: 'pp' },
    hashed: false,
    token: {
      colorPrimary: p.primary, colorPrimaryHover: p.primaryHover, colorPrimaryActive: p.primaryActive,
      colorPrimaryBg: p.primarySoft, colorPrimaryBgHover: p.primarySoftHover, colorLink: p.link, colorLinkHover: p.linkHover, colorLinkActive: p.primaryActive,
      colorSuccess: p.greenText, colorSuccessText: p.greenText, colorSuccessBg: p.greenSoft,
      colorWarning: p.warningText, colorWarningText: p.warningText, colorWarningBg: p.warningSoft,
      colorError: p.error, colorInfo: p.primary, colorInfoBg: p.primarySoft, colorInfoBorder: p.infoBorder,
      colorBgLayout: p.bg, colorBgContainer: p.surface, colorBgElevated: dark ? p.borderSoft : p.surface,
      colorFillAlter: p.cloud, colorBorder: p.border, colorBorderSecondary: p.borderSoft, colorSplit: p.borderSoft,
      colorText: p.text, colorTextHeading: p.text, colorTextSecondary: p.muted, colorTextTertiary: p.muted, colorTextDescription: p.muted,
      colorTextPlaceholder: p.placeholder,
      colorTextLightSolid: p.onPrimary,
      fontFamily: FONT_SANS, fontSize: 14, fontSizeHeading1: 28, fontSizeHeading2: 22, fontSizeHeading3: 18,
      borderRadius: 6, borderRadiusLG: 8,
      motion: !reducedMotion, wireframe: false,
    },
    components: {
      Button: { primaryColor: p.onPrimary, defaultHoverColor: p.linkHover, defaultHoverBorderColor: p.primary, controlOutline: 'rgba(0,113,227,.25)', defaultShadow: 'none', primaryShadow: 'none', fontWeight: 500 },
      Layout: { bodyBg: p.bg, headerBg: p.surface, headerHeight: 56, headerPadding: '0 16px', siderBg: p.cloud, footerBg: p.bg, triggerBg: p.cloud, triggerColor: p.text },
      Menu: { itemSelectedBg: p.primarySoft, itemSelectedColor: p.link, itemBg: 'transparent', activeBarBorderWidth: 0 },
      Tag: { defaultBg: p.cloud, defaultColor: p.text },
      Statistic: { contentFontSize: 22 },
      Segmented: { trackBg: p.cloud },
    },
  };
}
