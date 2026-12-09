// Global Ant Design theme (tokens + component tokens) for the PerkPilot luxury brand. See docs/BRAND.md.
import { theme as antdTheme, type ThemeConfig } from 'antd';
import { FONT_SANS, palette, type Mode } from './palette';

/**
 * Light: ink-navy primary (checkboxes, switches, focus) with champagne-gold primary buttons (navy text, 7.9:1).
 * Dark: gold primary everywhere (navy text on gold).
 */
export function buildTheme(mode: Mode, reducedMotion = false): ThemeConfig {
  const p = palette[mode];
  const dark = mode === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    cssVar: { key: 'pp' },
    hashed: false,
    token: {
      colorPrimary: p.primary,
      colorLink: p.link, colorLinkHover: p.linkHover, colorLinkActive: p.linkHover,
      colorSuccess: p.success, colorWarning: p.warning, colorError: p.danger, colorInfo: p.info,
      colorSuccessText: p.success, colorWarningText: p.warningText, colorErrorText: p.danger, colorInfoText: p.info,
      colorBgLayout: p.bg, colorBgContainer: p.surface, colorBgElevated: p.surface,
      colorBorder: p.border, colorBorderSecondary: p.borderSoft, colorSplit: p.borderSoft,
      colorText: p.text, colorTextHeading: p.text, colorTextSecondary: p.text2, colorTextTertiary: p.text3,
      colorTextDescription: p.text3, colorTextPlaceholder: p.placeholder, colorTextLabel: p.text2,
      colorFillAlter: p.surface2,
      fontFamily: FONT_SANS, fontSize: 16, fontSizeLG: 17, fontSizeSM: 14, fontSizeHeading1: 40, fontSizeHeading2: 30, fontSizeHeading3: 22,
      lineHeight: 1.55,
      borderRadius: 12, borderRadiusLG: 16, borderRadiusSM: 10, borderRadiusXS: 6,
      controlHeight: 44, controlHeightLG: 52, controlHeightSM: 36,
      controlOutline: dark ? 'rgba(216,182,110,.28)' : 'rgba(11,20,38,.12)', controlOutlineWidth: 3,
      lineWidthFocus: 2,
      boxShadow: dark ? '0 24px 48px -20px rgba(0,0,0,.8)' : '0 2px 4px rgba(11,20,38,.04), 0 22px 48px -20px rgba(11,20,38,.26)',
      boxShadowSecondary: dark ? '0 24px 48px -16px rgba(0,0,0,.85)' : '0 4px 8px rgba(11,20,38,.06), 0 30px 60px -24px rgba(11,20,38,.34)',
      motion: !reducedMotion,
      motionDurationFast: '0.16s', motionDurationMid: '0.24s', motionDurationSlow: '0.32s',
      motionEaseInOut: 'cubic-bezier(.2,.7,.2,1)', motionEaseOut: 'cubic-bezier(.2,.7,.2,1)',
      wireframe: false,
    },
    components: {
      Button: {
        colorPrimary: p.gold, colorPrimaryHover: p.goldHover, colorPrimaryActive: p.goldActive, primaryColor: p.onGold,
        colorPrimaryBorder: p.gold, colorTextLightSolid: p.onGold,
        primaryShadow: dark ? 'none' : '0 10px 24px -12px rgba(169,133,61,.7)',
        defaultShadow: 'none', dangerShadow: 'none',
        fontWeight: 600, controlHeight: 44, controlHeightLG: 52, contentFontSizeLG: 17, paddingInlineLG: 28,
        defaultBorderColor: p.border, defaultBg: p.surface,
      },
      Card: { headerFontSize: 18, paddingLG: 24, colorBorderSecondary: p.borderSoft },
      Tabs: { inkBarColor: p.gold, itemSelectedColor: p.text, itemHoverColor: p.text, itemColor: p.text2, titleFontSize: 16, horizontalItemPadding: '12px 4px' },
      Segmented: { itemSelectedBg: dark ? '#22305A' : p.surface, trackBg: p.surface2, itemColor: p.text2, itemHoverColor: p.text, itemSelectedColor: p.text, controlHeight: 44 },
      Drawer: { colorBgElevated: p.surface },
      Modal: { titleFontSize: 22, contentBg: p.surface, headerBg: p.surface },
      Input: { controlHeight: 48, controlHeightLG: 56, activeShadow: dark ? '0 0 0 3px rgba(216,182,110,.25)' : '0 0 0 3px rgba(201,164,92,.25)', activeBorderColor: p.gold, hoverBorderColor: dark ? p.goldHover : p.goldHover },
      Select: { controlHeight: 48, optionHeight: 44, optionSelectedBg: p.goldSoft, activeBorderColor: p.gold, hoverBorderColor: p.goldHover },
      Tag: { defaultBg: p.surface2, defaultColor: p.text2, borderRadiusSM: 999 },
      Progress: { defaultColor: p.gold, remainingColor: dark ? '#22305A' : '#EEE8DC', circleTextColor: p.text },
      Steps: { colorPrimary: dark ? p.gold : p.primary, dotSize: 10, iconSize: 36, titleLineHeight: 22 },
      Timeline: { dotBg: p.surface, tailColor: p.borderSoft, itemPaddingBottom: 22 },
      List: { itemPadding: '14px 0', metaMarginBottom: 4 },
      Result: { titleFontSize: 24, subtitleFontSize: 16, iconFontSize: 64 },
      Empty: { colorTextDescription: p.text2 },
      Skeleton: { gradientFromColor: dark ? 'rgba(241,236,226,.06)' : 'rgba(11,20,38,.06)', gradientToColor: dark ? 'rgba(241,236,226,.12)' : 'rgba(11,20,38,.11)', borderRadiusSM: 8 },
      Statistic: { titleFontSize: 14, contentFontSize: 30 },
      Form: { labelFontSize: 15, labelColor: p.text, verticalLabelPadding: '0 0 6px', itemMarginBottom: 20 },
      Checkbox: { colorPrimary: dark ? p.gold : p.primary, colorWhite: dark ? p.onGold : '#FFFFFF', controlInteractiveSize: 22 },
      Switch: { colorPrimary: dark ? p.gold : p.success, colorPrimaryHover: dark ? p.goldHover : '#0B6A51', handleBg: '#FFFFFF', trackHeight: 28, handleSize: 24, trackMinWidth: 52 },
      Notification: { width: 380, colorBgElevated: dark ? '#16224A' : palette.navy, colorText: '#F1ECE2', colorTextHeading: '#F1ECE2', colorIcon: '#C9C2B4', colorIconHover: '#FFFFFF' },
      Message: { contentBg: dark ? '#16224A' : palette.navy, colorText: '#F1ECE2' },
      Alert: { withDescriptionPadding: '16px 20px', defaultPadding: '12px 16px' },
      Collapse: { headerPadding: '14px 18px', contentPadding: '4px 18px 18px', headerBg: p.surface },
      Dropdown: { controlItemBgHover: p.surface2, paddingBlock: 10 },
      Tooltip: { colorBgSpotlight: palette.navy },
      Layout: { bodyBg: p.bg, headerBg: p.bg, siderBg: palette.navy, headerHeight: 68, headerPadding: '0 24px', footerBg: p.bg },
      Avatar: { colorTextPlaceholder: palette.navy },
    },
  };
}
