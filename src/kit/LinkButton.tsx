import { Button, type ButtonProps } from 'antd';

/**
 * An antd Button that is a real link to an app route (HashRouter: href="#/route"), so it opens in a new tab,
 * reads as a link to screen readers, and keeps antd's look.  <LinkButton to="/free-money" type="primary">…</LinkButton>
 */
export function LinkButton({ to, ...rest }: Omit<ButtonProps, 'href'> & { to: string }) {
  return <Button {...rest} href={`#${to.startsWith('/') ? to : '/' + to}`} />;
}
