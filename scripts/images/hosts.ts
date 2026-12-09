/* Issuer / card-network domains (and the issuer CDNs they use) that card images may be linked from.
   Aggregators and affiliate sites (NerdWallet, CreditCards.com, The Points Guy, Bankrate, ...) are deliberately absent. */
export const ISSUER_HOST_SUFFIXES = [
  'americanexpress.com', 'aexp-static.com', 'aexp.com',
  'chase.com', 'capitalone.com', 'citi.com', 'citibank.com', 'discover.com', 'discovercard.com',
  'wellsfargo.com', 'bankofamerica.com', 'usbank.com', 'barclays.com', 'barclaysus.com', 'barclaycardus.com',
  'apple.com', 'delta.com', 'jetblue.com', 'marriott.com', 'navyfederal.org', 'penfed.org', 'usaa.com', 'pnc.com',
  'amazon.com', 'media-amazon.com', 'mastercard.com', 'visa.com', 'synchrony.com', 'sofi.com', 'bilt.com',
  'robinhood.com', 'paypal.com', 'fidelity.com', 'samsclub.com', 'walmart.com', 'united.com', 'hilton.com', 'ihg.com',
];
/** Only valid on entries that record a license (Wikimedia Commons). */
export const COMMONS_SUFFIXES = ['wikimedia.org'];

const hit = (host: string, list: string[]) => list.some((s) => host === s || host.endsWith(`.${s}`));
export function isIssuerHost(host: string): boolean { return hit(host.toLowerCase(), ISSUER_HOST_SUFFIXES); }
export function isCommonsHost(host: string): boolean { return hit(host.toLowerCase(), COMMONS_SUFFIXES); }
