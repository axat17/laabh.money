// Global Ant Design ConfigProvider: brand tokens, light/dark (device or the person's choice), reduced motion.
import { ConfigProvider, theme as antdTheme } from 'antd';
import enUS from 'antd/es/locale/en_US';
import { useEffect, useMemo, type ReactNode } from 'react';
import { buildTheme } from './antdTheme';
import { useReducedMotion, useTheme } from './mode';

/** Paints the page background + native form colours from the active tokens (antd does not style <body>). */
function BodyPaint() {
  const { token } = antdTheme.useToken();
  const [mode] = useTheme();
  useEffect(() => {
    document.body.style.background = token.colorBgLayout;
    document.body.style.color = token.colorText;
    document.documentElement.style.colorScheme = mode;
  }, [token.colorBgLayout, token.colorText, mode]);
  return null;
}

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode] = useTheme();
  const reduced = useReducedMotion();
  const theme = useMemo(() => buildTheme(mode, reduced), [mode, reduced]);
  return (
    <ConfigProvider theme={theme} locale={enUS} wave={{ disabled: true }}
      form={{ requiredMark: false, validateMessages: { required: 'Please fill this in.' } }}>
      <BodyPaint />
      {children}
    </ConfigProvider>
  );
}
