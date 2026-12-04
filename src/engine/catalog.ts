import { CATEGORIES, type Card, type Category } from './types';

/**
 * Team 508 · Experiment 2 card catalog (15 archetypes).
 * Terms are market-typical ASSUMPTIONS copied from CardFit_Experiment2_Dataset.xlsx,
 * not issuer quotes. Verify each row against the issuer page before running on real people.
 *
 * Rate order: grocery, dining, transit, travel, online, bills, entertainment, other (in %).
 */
export function card(
  id: string,
  name: string,
  annualFee: number,
  ratesPct: number[],
  maxAnnualReward: number,
  signUpBonus: number,
  minSpend3Mo: number,
  aprPct: number,
  bt?: [introMonths: number, feePct: number],
): Card {
  const rates = Object.fromEntries(
    CATEGORIES.map((c, i) => [c, ratesPct[i] / 100]),
  ) as Record<Category, number>;
  return {
    id,
    name,
    annualFee,
    rates,
    maxAnnualReward,
    signUpBonus,
    minSpend3Mo,
    apr: aprPct / 100,
    balanceTransfer: bt ? { introMonths: bt[0], fee: bt[1] / 100 } : undefined,
  };
}

const flat = (pct: number) => Array(8).fill(pct);

export const CATALOG: Card[] = [
  card('C01', 'Flat 1% starter', 0, flat(1), 0, 0, 0, 26.99),
  card('C02', 'Flat 1.5% unlimited', 0, flat(1.5), 0, 200, 500, 25.49),
  card('C03', 'Flat 2% unlimited', 0, flat(2), 0, 200, 500, 24.49),
  card('C04', 'Groceries & dining 3%', 0, [3, 3, 1, 1, 1, 1, 1, 1], 450, 200, 500, 25.99),
  card('C05', 'Dining & entertainment 4%', 0, [1, 4, 1, 1, 1, 1, 4, 1], 400, 150, 500, 26.49),
  card('C06', 'Online retail 5%', 0, [1, 1, 1, 1, 5, 1, 1, 1], 350, 150, 500, 26.99),
  card('C07', 'Gas & transit 3%', 0, [1, 1, 3, 1, 1, 1, 1, 1], 300, 100, 500, 25.99),
  card('C08', 'Rotating 5% categories', 0, [5, 1, 1, 1, 5, 1, 1, 1], 300, 200, 500, 26.24),
  card('C09', '0% transfer 21 months', 0, flat(0), 0, 0, 0, 24.99, [21, 3]),
  card('C10', '0% transfer 18 months + 1.5%', 0, flat(1.5), 0, 0, 0, 25.49, [18, 3]),
  card('C11', '0% transfer 15 months + 2%', 0, flat(2), 0, 100, 500, 24.99, [15, 3]),
  card('C12', 'Student 1.5%', 0, flat(1.5), 0, 50, 0, 24.99),
  card('C13', 'Travel 3x, $95 fee', 95, [1, 2, 1, 3, 1, 1, 1, 1], 0, 300, 1000, 23.99),
  card('C14', 'Secured starter 1%', 0, flat(1), 0, 0, 0, 27.99),
  card('C15', 'Groceries & dining 4%, $95 fee', 95, [4, 4, 1, 1, 1, 1, 1, 1], 600, 300, 1000, 24.49),
];

/** Control B: the flat 2% no-fee card every "best cashback" list leads with. */
export const GENERIC_CARD_ID = 'C03';

export const getCard = (id: string): Card => {
  const c = CATALOG.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
};
