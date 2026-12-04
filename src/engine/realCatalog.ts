import { card } from './catalog';
import type { Card, CardSource } from './types';

/**
 * Real US cards for NYC students and first-jobbers, from issuer pages checked 2026-12-03.
 * Terms change often: re-check every source before a demo or a test with real people.
 *
 * Rule for anything not confirmed on the issuer page: be conservative, never flattering.
 *  - Unknown balance-transfer fee → the 0% transfer offer is not modelled.
 *  - Unknown sign-up bonus → $0.
 *  - Unknown APR → the card is left out of the ranking (see EXCLUDED_REAL_CARDS).
 * Purchase APR is the HIGH end of the issuer's range: students usually get the top rate.
 * maxAnnualReward caps the whole reward total, which understates cards whose cap applies
 * only to the bonus tier. Again conservative.
 *
 * Rate order: grocery, dining, transit, travel, online, bills, entertainment, other (in %).
 */
const CHECKED = '2026-12-03';

/** Card images downloaded 2026-12-03 from the same issuer pages (see the source URLs). */
const ART: Record<string, string> = {
  R01: 'R01.webp', R02: 'R02.webp', R03: 'R03.png', R04: 'R04.png', R05: 'R05.png',
  R06: 'R06.png', R07: 'R07.webp', R08: 'R08.avif', R09: 'R09.png', R11: 'R11.png',
};

function real(c: Card, source: Omit<CardSource, 'checked'>, extra: Partial<Card> = {}): Card {
  const art = ART[c.id] ? `/cards/${ART[c.id]}` : undefined;
  return { ...c, ...extra, source: { ...source, checked: CHECKED, art } };
}

const flat = (pct: number) => Array(8).fill(pct);

export const REAL_CATALOG: Card[] = [
  real(card('R01', 'Discover it Student Cash Back', 0, [2, 2, 2, 1, 2, 1, 1, 1], 300, 0, 0, 25.74), {
    issuer: 'Discover', confidence: 'issuer', url: 'https://www.discover.com/credit-cards/student-credit-card/',
    note: '5% rotating quarterly categories (up to $1,500/qtr, activation required) averaged as 2% on groceries, dining, gas and online. Cashback Match: year-1 cash back matched.',
  }, { bonusMatch: true }),
  real(card('R02', 'Discover it Student Chrome', 0, [1, 2, 2, 1, 1, 1, 1, 1], 80, 0, 0, 25.74), {
    issuer: 'Discover', confidence: 'issuer', url: 'https://www.discover.com/credit-cards/student-credit-card/',
    note: '2% at gas stations and restaurants on up to $1,000/qtr combined. Public transit earns 1% but is counted at 2% here. Cashback Match: year-1 cash back matched.',
  }, { bonusMatch: true }),
  real(card('R03', 'Capital One Savor Student', 0, [3, 3, 1, 1, 1, 1, 3, 1], 0, 50, 100, 28.74), {
    issuer: 'Capital One', confidence: 'issuer', url: 'https://www.capitalone.com/credit-cards/savor-student/',
    note: '3% on groceries, dining, entertainment and popular streaming. Portal-only travel and entertainment rates left out.',
  }),
  real(card('R04', 'Capital One Quicksilver Student', 0, flat(1.5), 0, 50, 100, 28.74), {
    issuer: 'Capital One', confidence: 'issuer', url: 'https://www.capitalone.com/credit-cards/quicksilver-student/',
  }),
  real(card('R05', 'Chase Freedom Rise', 0, flat(1.5), 0, 25, 0, 27.99), {
    issuer: 'Chase', confidence: 'issuer', url: 'https://creditcards.chase.com/cash-back-credit-cards/freedom/rise',
    note: '$25 statement credit for enrolling in autopay within 3 months. Built for students and people new to credit.',
  }),
  real(card('R06', 'Chase Freedom Unlimited', 0, [1.5, 3, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], 0, 200, 500, 27.99), {
    issuer: 'Chase', confidence: 'issuer', url: 'https://creditcards.chase.com/cash-back-credit-cards/freedom/unlimited',
    note: '15-month 0% intro APR exists, but the transfer fee is not on the product page, so it is not modelled. Drugstore and Chase Travel rates left out.',
  }),
  real(card('R07', 'Citi Double Cash', 0, flat(2), 0, 0, 0, 28.74, [18, 3]), {
    issuer: 'Citi', confidence: 'secondary', url: 'https://www.citi.com/credit-cards/citi-double-cash-credit-card',
    note: 'Issuer page did not load its values; APR and transfer terms come from Citi pricing text seen via search. Sign-up bonus unconfirmed, counted as $0. 3% transfer fee applies in the first 4 months.',
  }),
  real(card('R08', 'Wells Fargo Active Cash', 0, flat(2), 0, 100, 500, 28.74), {
    issuer: 'Wells Fargo', confidence: 'issuer', url: 'https://creditcards.wellsfargo.com/active-cash-credit-card/',
    note: '12-month 0% intro APR exists, but the transfer fee is not on the product page, so it is not modelled.',
  }),
  real(card('R09', 'Bank of America Customized Cash Rewards (Student)', 0, [2, 1, 1, 1, 3, 3, 3, 1], 300, 200, 1000, 27.49, [15, 3]), {
    issuer: 'Bank of America', confidence: 'issuer', url: 'https://www.bankofamerica.com/credit-cards/products/student-cash-back-credit-card/',
    note: '3% choice category set to online shopping, which BofA defines to include cable, internet, phone and streaming. 3% and 2% apply to the first $2,500/qtr combined. 3% transfer fee in the first 60 days.',
  }),
  real(card('R11', 'Amex Blue Cash Everyday', 0, [3, 1, 1, 1, 1, 1, 1, 1], 180, 200, 1000, 28.74), {
    issuer: 'American Express', confidence: 'secondary', url: 'https://www.americanexpress.com/us/credit-cards/card/blue-cash-everyday/',
    note: 'Issuer page did not load; terms from Amex page text seen via search. 3% at U.S. supermarkets on up to $6,000/yr. Bonus needs $2,000 in 6 months, entered as $1,000 per 3 months. Transfer fee unconfirmed, not modelled.',
  }),
];

/** Researched but left out of the ranking, and why. Shown under the Engine table. */
export const EXCLUDED_REAL_CARDS: { name: string; reason: string }[] = [
  { name: 'Amex Blue Cash Preferred', reason: 'purchase APR could not be confirmed' },
  { name: 'Wells Fargo Reflect', reason: 'issuer page says the offer is unavailable' },
];

/** Flat 2%, no fee, confirmed on the issuer page: the "best cashback list" control. */
export const REAL_GENERIC_ID = 'R08';
