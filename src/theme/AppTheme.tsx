// Global Ant Design ConfigProvider: brand tokens, light/dark (device or the person's choice), reduced motion.
import { ConfigProvider } from 'antd';
import enUS from 'antd/es/locale/en_US';
import { useMemo, type ReactNode } from 'react';
import { buildTheme } from './antdTheme';
import { useReducedMotion, useTheme } from './mode';

export function AppTheme({ children }: { children: ReactNode }) {
  const [mode] = useTheme();
  const reduced = useReducedMotion();
  const theme = useMemo(() => buildTheme(mode, reduced), [mode, reduced]);
  return (
    <ConfigProvider theme={theme} locale={enUS} wave={{ disabled: true }} componentSize="middle"
      form={{ requiredMark: false, validateMessages: { required: 'Please fill this in.' } }}>
      {children}
    </ConfigProvider>
  );
}
