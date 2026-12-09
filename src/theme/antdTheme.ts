// Stock Ant Design, themed ONLY through ConfigProvider tokens (docs/BRAND-V2.md). Default density: 14px text, 32px controls, radius 6/8.
import { theme as antdTheme, type ThemeConfig } from 'antd';
import { FONT_SANS, palette, type Mode } from './palette';

export function buildTheme(mode: Mode, reducedMotion = false): ThemeConfig {
  const p = palette[mode];
  const dark = mode === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    cssVar: { key: 'pp' },
    hashed: false,
    token: {
      colorPrimary: p.primary, colorPrimaryHover: p.primaryHover, colorPrimaryActive: p.primaryActive,
      colorPrimaryBg: dark ? '#1A3A39' : '#E4EEEC', colorPrimaryBgHover: dark ? '#1F4543' : '#D5E5E2', colorLink: p.primary, colorLinkHover: p.primaryHover, colorLinkActive: p.primaryActive,
      colorSuccess: dark ? p.green : p.greenText, colorSuccessText: p.greenText, colorSuccessBg: p.greenSoft,
      colorWarning: dark ? p.warning : p.warningText, colorWarningText: p.warningText, colorWarningBg: p.warningSoft,
      colorError: p.error, colorInfo: p.primary, colorInfoBg: dark ? '#1A3A39' : '#E4EEEC', colorInfoBorder: dark ? '#2B5654' : '#B7D0CC',
      colorBgLayout: p.bg, colorBgContainer: p.surface, colorBgElevated: dark ? p.sand : p.surface,
      colorFillAlter: p.sand, colorBorder: p.border, colorBorderSecondary: p.borderSoft, colorSplit: p.borderSoft,
      colorText: p.text, colorTextHeading: p.text, colorTextSecondary: p.muted, colorTextTertiary: p.muted, colorTextDescription: p.muted,
      colorTextPlaceholder: dark ? '#8FA19B' : '#6B7774',
      colorTextLightSolid: p.onPrimary,
      fontFamily: FONT_SANS, fontSize: 14, fontSizeHeading1: 28, fontSizeHeading2: 22, fontSizeHeading3: 18,
      borderRadius: 6, borderRadiusLG: 8,
      motion: !reducedMotion, wireframe: false,
    },
    components: {
      Button: { primaryColor: p.onPrimary, defaultShadow: 'none', primaryShadow: 'none', fontWeight: 500 },
      Layout: { bodyBg: p.bg, headerBg: p.surface, headerHeight: 56, headerPadding: '0 16px', siderBg: p.surface, footerBg: p.bg, triggerBg: p.sand, triggerColor: p.text },
      Menu: { itemSelectedBg: dark ? p.sand : '#E4EEEC', itemSelectedColor: dark ? p.primary : p.primary, itemBg: 'transparent', activeBarBorderWidth: 0 },
      Tag: { defaultBg: p.sand, defaultColor: p.text },
      Statistic: { contentFontSize: 22 },
      Segmented: { trackBg: p.sand },
    },
  };
}
