export interface RobotsRules { allow: string[]; disallow: string[]; crawlDelaySec?: number }

/** Parse robots.txt, selecting the group for `agent` (substring match on product token) or falling back to `*`. */
export function parseRobots(text: string, agent: string): RobotsRules {
  const token = agent.split(/[\s/(]/)[0].toLowerCase();
  const groups: { agents: string[]; rules: RobotsRules }[] = [];
  let cur: { agents: string[]; rules: RobotsRules } | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const i = line.indexOf(':');
    if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    const v = line.slice(i + 1).trim();
    if (k === 'user-agent') {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: { allow: [], disallow: [] } }; groups.push(cur); }
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (k === 'allow' && v) cur.rules.allow.push(v);
    else if (k === 'disallow' && v) cur.rules.disallow.push(v);
    else if (k === 'crawl-delay' && !isNaN(Number(v))) cur.rules.crawlDelaySec = Number(v);
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && token.includes(a)));
  const pick = specific.length ? specific : groups.filter((g) => g.agents.includes('*'));
  const out: RobotsRules = { allow: [], disallow: [] };
  for (const g of pick) {
    out.allow.push(...g.rules.allow);
    out.disallow.push(...g.rules.disallow);
    if (g.rules.crawlDelaySec !== undefined) out.crawlDelaySec = g.rules.crawlDelaySec;
  }
  return out;
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp('^' + body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''));
  return re.test(path);
}

/** Longest matching rule wins; ties go to allow. */
export function isAllowed(rules: RobotsRules, path: string): boolean {
  let best = -1;
  let allowed = true;
  for (const p of rules.disallow) if (matches(p, path) && p.length > best) { best = p.length; allowed = false; }
  for (const p of rules.allow) if (matches(p, path) && p.length >= best) { best = p.length; allowed = true; }
  return allowed;
}
