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
  /** Discover-style Cashback Match: year-1 cash back is matched dollar for dollar. */
  bonusMatch?: boolean;
  /** Real cards only: where the terms came from. Archetype cards have none. */
  source?: CardSource;
}

export interface CardSource {
  issuer: string;
  url: string;
  /** ISO date the issuer page was checked. */
  checked: string;
  /** 'issuer' = read on the live issuer page; 'secondary' = issuer text seen via search, not confirmed live. */
  confidence: 'issuer' | 'secondary';
  /** Simplifications made to fit the card into the 8 categories. Shown in the Engine tab. */
  note?: string;
  /** Official card image from the issuer's product page, saved under public/cards/ (shown unaltered, credited). */
  art?: string;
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
  /** What lands on payday, shown on the calendar. Optional: a CSV upload may not know it. */
  income?: { label: string; amount: number };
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
