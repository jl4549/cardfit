import Papa from 'papaparse';
import { CATEGORIES, type BnplPlan, type Category, type Profile, type Spend } from './types';

/** Keyword rules: first match wins, anything unmatched is "other". */
const RULES: [Category, RegExp][] = [
  ['dining', /restaurant|cafe|coffee|starbucks|chipotle|sweetgreen|pizza|doordash|uber eats|grubhub|seamless|\bbar\b|kitchen|shake shack|mcdonald/i],
  ['grocery', /trader joe|whole foods|grocery|market|wegmans|safeway|kroger|aldi|key food|instacart|fairway/i],
  ['online', /amazon|etsy|shein|target\.com|ebay|temu|asos/i],
  ['transit', /mta|omny|uber|lyft|subway|citi bike|nj transit|shell|exxon|mobil|chevron|\bgas\b/i],
  ['travel', /airline|delta|jetblue|united|amtrak|hotel|airbnb|expedia/i],
  ['bills', /con ed|coned|verizon|t-mobile|at&t|spectrum|electric|utility|netflix|spotify|hulu|disney|insurance/i],
  ['entertainment', /amc|cinema|ticket|concert|bowling|museum|steam|playstation/i],
];
const BNPL = /klarna|affirm|afterpay|\bzip\b|quadpay|pay in 4/i;

export function categorize(description: string): Category {
  return RULES.find(([, re]) => re.test(description))?.[0] ?? 'other';
}

export interface ParsedStatement {
  profile: Profile;
  transactions: number;
  months: number;
}

/**
 * Read a bank-statement CSV with date, description and amount columns (spending positive).
 * BNPL lines become plans; a row described "balance" sets checking. Runs in the browser only.
 */
export function parseStatement(text: string): ParsedStatement {
  const { data } = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  if (!data.length) throw new Error('The file has no rows.');
  const cols = Object.keys(data[0]);
  const find = (...keys: string[]) => cols.find((c) => keys.some((k) => c.includes(k)));
  const dateCol = find('date');
  const descCol = find('desc', 'name', 'merchant');
  const amtCol = find('amount');
  if (!dateCol || !descCol || !amtCol) throw new Error('Needs date, description and amount columns.');

  const spend = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Spend;
  const plans = new Map<string, BnplPlan>();
  let checking: number | null = null;
  let min = Infinity;
  let max = -Infinity;
  let n = 0;

  for (const row of data) {
    const desc = row[descCol] ?? '';
    const amount = parseFloat((row[amtCol] ?? '').replace(/[$,]/g, ''));
    if (Number.isNaN(amount)) continue;
    if (/^balance$/i.test(desc.trim())) {
      checking = amount;
      continue;
    }
    if (amount <= 0) continue;
    const t = Date.parse(row[dateCol]);
    if (!Number.isNaN(t)) {
      min = Math.min(min, t);
      max = Math.max(max, t);
    }
    n++;
    const bnpl = desc.match(BNPL);
    if (bnpl) {
      const provider = bnpl[0].replace(/^\w/, (c) => c.toUpperCase());
      plans.set(provider, {
        id: `csv-${provider}`,
        provider,
        item: 'Detected from statement',
        amount,
        dueInDays: 7 + plans.size * 4,
        paymentsLeft: 3,
      });
      continue;
    }
    spend[categorize(desc)] += amount;
  }

  const months = Number.isFinite(min) ? Math.max(1, Math.round((max - min) / 2.63e9)) : 1;
  for (const c of CATEGORIES) spend[c] = Math.round(spend[c] / months);

  return {
    transactions: n,
    months,
    profile: {
      key: 'upload',
      name: 'You',
      tag: 'Uploaded statement',
      checking: checking ?? 800,
      daysToPayday: 10,
      carriedBalance: 0,
      currentCardId: 'C01',
      monthlySpend: spend,
      plans: [...plans.values()],
    },
  };
}
