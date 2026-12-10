// "Book a different airline": pure path-finding. Two steps are built ONLY from same-alliance membership.
import type { AirlineEntry, Currency } from '../schema';

export interface AirlinePath {
  /** 1 = the points move straight to that airline; 2 = move to a same-alliance program, then book that airline. */
  steps: 1 | 2;
  airline: string;
  alliance: AirlineEntry['alliance'];
  /** Program the points move to (for 1 step this is the airline's own program). */
  via: string;
  /** Airline that runs `via` (the airline you move points to). */
  viaAirline: string;
}

const find = (airlines: AirlineEntry[], name: string) => airlines.find(a => a.airline === name);
const bySteps = (a: AirlinePath, b: AirlinePath) => a.steps - b.steps || a.airline.localeCompare(b.airline) || a.via.localeCompare(b.via);

/** Airline-program partners of this currency that we know about. */
function partnerEntries(currency: Pick<Currency, 'partners'>, airlines: AirlineEntry[]): AirlineEntry[] {
  const out: AirlineEntry[] = [];
  for (const p of currency.partners) {
    const e = p.type === 'airline' ? airlines.find(a => a.program === p.name) : undefined;
    if (e && !out.includes(e)) out.push(e);
  }
  return out;
}

/** Every way these points can get you onto `airline`, 1-step first. Unknown airline -> []. */
export function pathsTo(currency: Pick<Currency, 'partners'>, airline: string, airlines: AirlineEntry[]): AirlinePath[] {
  const target = find(airlines, airline);
  if (!target) return [];
  const mk = (v: AirlineEntry, steps: 1 | 2): AirlinePath => ({ steps, airline: target.airline, alliance: target.alliance, via: v.program, viaAirline: v.airline });
  const partners = partnerEntries(currency, airlines);
  if (partners.includes(target)) return [mk(target, 1)]; // direct works: simplest, so no longer routes
  if (target.alliance === 'none') return [];
  return partners.filter(v => v.alliance === target.alliance).map(v => mk(v, 2)).sort(bySteps);
}

/** Every airline these points can reach (1 step or 2), one row per airline plus its routes. 1-step first. */
export function reachableAirlines(currency: Pick<Currency, 'partners'>, airlines: AirlineEntry[]): { airline: string; paths: AirlinePath[] }[] {
  return airlines
    .map(a => ({ airline: a.airline, paths: pathsTo(currency, a.airline, airlines) }))
    .filter(r => r.paths.length)
    .sort((a, b) => a.paths[0].steps - b.paths[0].steps || a.airline.localeCompare(b.airline));
}
