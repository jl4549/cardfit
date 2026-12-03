import type { BnplPlan, Profile } from './types';

export interface TrackerResult {
  plans: (BnplPlan & { date: Date })[];
  beforePayday: (BnplPlan & { date: Date })[];
  dueBeforePayday: number;
  totalOwed: number;
  /** Checking minus every BNPL payment that lands before payday. */
  safeToSpend: number;
  /** Expected day-to-day spending until payday, at the person's usual pace. */
  paceUntilPayday: number;
  /** safeToSpend − pace. Negative means a shortfall ("warned, not fined"). */
  cushion: number;
}

export function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

export function track(p: Profile, today = new Date()): TrackerResult {
  today.setHours(0, 0, 0, 0);
  const plans = p.plans
    .map((x) => ({ ...x, date: addDays(today, x.dueInDays) }))
    .sort((a, b) => a.dueInDays - b.dueInDays);
  const beforePayday = plans.filter((x) => x.dueInDays <= p.daysToPayday);
  const dueBeforePayday = beforePayday.reduce((s, x) => s + x.amount, 0);
  const totalOwed = plans.reduce((s, x) => s + x.amount * x.paymentsLeft, 0);
  const safeToSpend = p.checking - dueBeforePayday;

  // Discretionary categories only: rent-like bills are already paid from checking.
  const s = p.monthlySpend;
  const daily = (s.dining + s.entertainment + s.online + s.transit) / 30;
  const paceUntilPayday = daily * p.daysToPayday;

  return {
    plans,
    beforePayday,
    dueBeforePayday,
    totalOwed,
    safeToSpend,
    paceUntilPayday,
    cushion: safeToSpend - paceUntilPayday,
  };
}
