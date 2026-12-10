// PerkPilot logo: the flat "P" mark (src/components/logoMark.ts) + a plain wordmark. One colour each; the mark switches with the theme.
import { Link as RouterLink } from 'react-router-dom';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useTheme } from '../theme/mode';
import { BLUE, BLUE_DARK, WHITE, markElements } from './logoMark';

export function LogoMark({ size = 32, tile = false }: { size?: number; tile?: boolean }) {
  const [mode] = useTheme();
  const inner = tile
    ? `<rect width="512" height="512" rx="112" fill="${BLUE}"/><g transform="translate(256 256) scale(.74) translate(-276 -256)">${markElements(WHITE)}</g>`
    : markElements(mode === 'dark' ? BLUE_DARK : BLUE);
  return <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: inner }} />;
}

/** Full lockup: mark + "PerkPilot". `compact` shows only the mark; `hideWordmark` hides the word visually (still read aloud). */
export function Logo({ compact = false, hideWordmark = false }: { compact?: boolean; hideWordmark?: boolean }) {
  return (
    <Link component={RouterLink} to="/" aria-label="PerkPilot home" color="text.primary" underline="none" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <LogoMark size={compact ? 28 : 30} />
      {!compact && !hideWordmark && <Typography component="span" sx={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1 }}>PerkPilot</Typography>}
    </Link>
  );
}
