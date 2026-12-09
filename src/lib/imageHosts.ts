// Pure helper (no store/React): which card-picture URLs we may ever load.
import { isCommonsHost, isIssuerHost } from '../../scripts/images/hosts';
import type { CardImage } from './schema';

/** The same allow-list validate-data enforces: https + issuer/network host (Commons only with licence + author). */
export function isAllowedImage(e: Pick<CardImage, 'url' | 'license' | 'author'> | null | undefined): boolean {
  if (!e) return false;
  try {
    const u = new URL(e.url);
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    return isIssuerHost(u.hostname) || (isCommonsHost(u.hostname) && !!e.license && !!e.author);
  } catch { return false; }
}
