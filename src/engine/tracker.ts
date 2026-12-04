import type { BnplPlan, Profile, Spend } from './types';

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
  /** What checking should hold right after payday: cushion + what lands. Estimate. */
  afterPayday: number;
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

  const paceUntilPayday = dailyPace(p) * p.daysToPayday;

  return {
    plans,
    beforePayday,
    dueBeforePayday,
    totalOwed,
    safeToSpend,
    paceUntilPayday,
    cushion: safeToSpend - paceUntilPayday,
    afterPayday: safeToSpend - paceUntilPayday + (p.income?.amount ?? 0),
  };
}

/** Usual day-to-day spending. Discretionary categories only: rent-like bills are already paid from checking. */
export function dailyPace(p: Profile): number {
  const s = p.monthlySpend;
  return (s.dining + s.entertainment + s.online + s.transit) / 30;
}

/** Usual day-to-day spending per week, the number people can actually estimate. */
export const weeklyPace = (p: Profile): number => dailyPace(p) * 7;

/**
 * Monthly spend with the day-to-day categories rescaled so weeklyPace() equals `weekly`.
 * Keeps the person's category mix (which drives the card match); only the level changes.
 */
export function withWeeklyPace(p: Profile, weekly: number): Spend {
  const s = p.monthlySpend;
  const target = (Math.max(0, weekly) * 30) / 7;
  const now = s.dining + s.entertainment + s.online + s.transit;
  if (now <= 0) return { ...s, dining: target };
  const k = target / now;
  return { ...s, dining: s.dining * k, entertainment: s.entertainment * k, online: s.online * k, transit: s.transit * k };
}

/**
 * Days between installments. Providers don't share cadence in a CSV, so this is an
 * assumption: Affirm bills monthly, pay-in-4 providers every two weeks.
 */
export const cadenceDays = (provider: string): number => (/affirm/i.test(provider) ? 30 : 14);

export interface ScheduledPayment {
  planId: string;
  provider: string;
  item: string;
  amount: number;
  /** Days from today. */
  day: number;
  date: Date;
  /** True for installments after the next one: dates are projected from the cadence. */
  estimated: boolean;
}

/** Every remaining installment of every plan, in date order (calendar view). */
export function schedule(p: Profile, today = new Date()): ScheduledPayment[] {
  today.setHours(0, 0, 0, 0);
  const out: ScheduledPayment[] = [];
  for (const plan of p.plans) {
    const step = cadenceDays(plan.provider);
    for (let i = 0; i < plan.paymentsLeft; i++) {
      const day = plan.dueInDays + i * step;
      out.push({ planId: plan.id, provider: plan.provider, item: plan.item, amount: plan.amount, day, date: addDays(today, day), estimated: i > 0 });
    }
  }
  return out.sort((a, b) => a.day - b.day);
}

/**
 * When the money runs out before payday. `day` is the first day on which checking, minus usual
 * spending so far, minus the BNPL payments already taken, drops below zero. `shortBy` is the gap
 * by payday, the same number as track().cushion, so the calendar agrees with the Home screen.
 * null = no shortfall before payday.
 */
export function shortfallDay(p: Profile): { day: number; shortBy: number } | null {
  const pace = dailyPace(p);
  const balanceOn = (d: number) =>
    p.checking - pace * d - p.plans.filter((x) => x.dueInDays <= Math.min(d, p.daysToPayday)).reduce((s, x) => s + x.amount, 0);
  for (let d = 0; d <= p.daysToPayday; d++) {
    if (balanceOn(d) < 0) return { day: d, shortBy: -balanceOn(p.daysToPayday) };
  }
  return null;
}
