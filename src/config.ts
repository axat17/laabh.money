// Change REPO once the project is published on GitHub.
export const REPO = 'axat17/laabh.money';
export const REPO_URL = `https://github.com/${REPO}`;
export const SITE_NAME = 'Laabh';
export const TAGLINE = 'Get the most from the cards you already have.';
export const STALE_DAYS = 90;

export function reportErrorUrl(card: { id: string; name: string; lastVerified: string }): string {
  const title = `Data error: ${card.name} (${card.id})`;
  const body = [
    `**Card:** ${card.name} (\`${card.id}\`)`,
    `**Last verified in Laabh:** ${card.lastVerified}`,
    '', '**What is wrong?**', '', '**Correct value and a source link:**', '',
  ].join('\n');
  return `${REPO_URL}/issues/new?labels=data-error&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
