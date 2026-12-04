import { CATALOG, GENERIC_CARD_ID, getCard } from './catalog';
import { CATEGORIES, type Card, type CardResult, type Spend } from './types';

/**
 * The matching engine. Pure arithmetic over the catalog, with the same rules as the
 * Experiment 2 "Backtest" tab, so the app and the spreadsheet agree to the cent:
 *
 *  - Rewards  = Σ yearly category spend × rate, capped at maxAnnualReward.
 *  - Bonus    = year 1 only, if a quarter of yearly spend clears minSpend3Mo.
 *  - Interest = carried balance × APR for the months not covered by a 0% intro,
 *               plus the transfer fee once. Year 2 pays full interest.
 */
export function totalSpend(yearly: Spend): number {
  return CATEGORIES.reduce((sum, c) => sum + yearly[c], 0);
}

export function evaluateCard(card: Card, yearly: Spend, carriedBalance: number): CardResult {
  let rewards = CATEGORIES.reduce((sum, c) => sum + yearly[c] * card.rates[c], 0);
  if (card.maxAnnualReward > 0) rewards = Math.min(rewards, card.maxAnnualReward);

  // Cashback Match doubles year-1 rewards; otherwise a fixed bonus if a quarter of yearly spend clears the minimum.
  const bonus = card.bonusMatch ? rewards : totalSpend(yearly) / 4 >= card.minSpend3Mo ? card.signUpBonus : 0;
  const fullInterest = carriedBalance * card.apr;

  let interestY1 = fullInterest;
  let transferFee = 0;
  const bt = card.balanceTransfer;
  if (bt && carriedBalance > 0) {
    transferFee = carriedBalance * bt.fee;
    interestY1 = (fullInterest * Math.max(0, 12 - bt.introMonths)) / 12;
  }
  const interestY2 = fullInterest;

  const year1 = rewards + bonus - card.annualFee - interestY1 - transferFee;
  const year2 = rewards - card.annualFee - interestY2;
  return {
    card,
    rewards,
    bonus,
    fee: card.annualFee,
    interestY1,
    interestY2,
    transferFee,
    year1,
    year2,
    twoYearAvg: (year1 + year2) / 2,
  };
}

/** What the person gets today on the card they already hold: no new bonus, no transfer. */
export function statusQuo(currentCardId: string, yearly: Spend, carriedBalance: number): CardResult {
  const card = getCard(currentCardId);
  const r = evaluateCard(card, yearly, carriedBalance);
  const net = r.rewards - card.annualFee - carriedBalance * card.apr;
  return {
    ...r,
    bonus: 0,
    transferFee: 0,
    interestY1: carriedBalance * card.apr,
    year1: net,
    year2: net,
    twoYearAvg: net,
  };
}

export type RankBy = 'twoYearAvg' | 'year1';

export interface MatchResult {
  yearlySpend: Spend;
  total: number;
  current: CardResult;
  ranked: CardResult[];
  pick: CardResult;
  generic: CardResult;
  /** Pick vs status quo, on the ranking metric. */
  saving: number;
  /** Pick vs the free 2% card, on the ranking metric. */
  edgeOverGeneric: number;
}

/**
 * Rank every card. Default is the 2-year average: a bonus pays once, a fee every year
 * (the team's "what changed" decision). Pass 'year1' to reproduce the M5 spreadsheet.
 */
export interface MatchOptions {
  /** Cards to rank. Default: the Experiment 2 archetypes (the spreadsheet contract). */
  catalog?: Card[];
  /** The free flat-2% control card inside that catalog. */
  genericId?: string;
}

export function match(
  monthlySpend: Spend,
  carriedBalance: number,
  currentCardId: string,
  rankBy: RankBy = 'twoYearAvg',
  { catalog = CATALOG, genericId = GENERIC_CARD_ID }: MatchOptions = {},
): MatchResult {
  const yearlySpend = Object.fromEntries(
    CATEGORIES.map((c) => [c, monthlySpend[c] * 12]),
  ) as Spend;
  const ranked = catalog.map((c) => evaluateCard(c, yearlySpend, carriedBalance)).sort(
    (a, b) => b[rankBy] - a[rankBy],
  );
  const current = statusQuo(currentCardId, yearlySpend, carriedBalance);
  const pick = ranked[0];
  const generic = ranked.find((r) => r.card.id === genericId);
  if (!generic) throw new Error(`Generic card ${genericId} is not in the catalog`);
  return {
    yearlySpend,
    total: totalSpend(yearlySpend),
    current,
    ranked,
    pick,
    generic,
    saving: pick[rankBy] - current[rankBy],
    edgeOverGeneric: pick[rankBy] - generic[rankBy],
  };
}
