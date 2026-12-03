/** Spending categories — same eight columns as the Experiment 2 "Spending" tab. */
export const CATEGORIES = [
  'grocery',
  'dining',
  'transit',
  'travel',
  'online',
  'bills',
  'entertainment',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  grocery: 'Groceries',
  dining: 'Dining',
  transit: 'Gas & transit',
  travel: 'Travel',
  online: 'Online shopping',
  bills: 'Bills & utilities',
  entertainment: 'Entertainment',
  other: 'Everything else',
};

/** Dollars per category. Monthly in a profile, yearly inside the engine. */
export type Spend = Record<Category, number>;

export interface Card {
  id: string;
  name: string;
  annualFee: number;
  /** Cash-back rate per category as a fraction (0.03 = 3%). */
  rates: Record<Category, number>;
  /** Ceiling on total annual reward dollars. 0 = uncapped. */
  maxAnnualReward: number;
  signUpBonus: number;
  /** Spend needed in the first 3 months to earn the bonus. */
  minSpend3Mo: number;
  /** Purchase APR as a fraction. */
  apr: number;
  balanceTransfer?: { introMonths: number; fee: number };
}

export interface BnplPlan {
  id: string;
  provider: string;
  item: string;
  amount: number;
  /** Days from today until the next payment. */
  dueInDays: number;
  paymentsLeft: number;
}

export interface Profile {
  key: string;
  name: string;
  tag: string;
  checking: number;
  daysToPayday: number;
  /** Credit-card balance carried month to month. 0 = pays in full. */
  carriedBalance: number;
  currentCardId: string;
  monthlySpend: Spend;
  plans: BnplPlan[];
}

export interface CardResult {
  card: Card;
  rewards: number;
  bonus: number;
  fee: number;
  interestY1: number;
  interestY2: number;
  transferFee: number;
  year1: number;
  year2: number;
  twoYearAvg: number;
}
