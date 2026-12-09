// PerkPilot paper-plane mark (yellow plane on a burgundy rounded square) + serif wordmark. Same art as public/icons/icon.svg.
import { Link } from 'react-router-dom';
import { FONT_SERIF, palette } from '../theme/palette';
import { useTheme } from '../theme/mode';

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" style={{ flex: 'none' }}>
      <rect width="512" height="512" rx="112" fill={palette.light.burgundy} />
      <g transform="translate(64 58) scale(12)"><path d="M5 17 27 6l-7 21-4.5-8.5z" fill={palette.light.yellow} /><path d="M15.5 18.5 27 6" stroke={palette.light.burgundy} strokeWidth="1.6" fill="none" /></g>
    </svg>
  );
}

/** "Perk" in ink + "Pilot" in burgundy (light) or #E0607F (dark), in Source Serif. */
export function Logo({ compact = false }: { compact?: boolean }) {
  const [mode] = useTheme();
  return (
    <Link to="/" aria-label="PerkPilot home" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: palette[mode].text }}>
      <LogoMark />
      {!compact && (
        <span style={{ fontFamily: FONT_SERIF, fontWeight: 600, fontSize: 20, lineHeight: 1 }}>
          Perk<span style={{ color: mode === 'dark' ? palette.dark.burgundy : palette.light.burgundy }}>Pilot</span>
        </span>
      )}
    </Link>
  );
}
