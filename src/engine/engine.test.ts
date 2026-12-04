import { describe, expect, it } from 'vitest';
import { getCard } from './catalog';
import { evaluateCard, match, statusQuo } from './engine';
import { REAL_CATALOG, REAL_GENERIC_ID } from './realCatalog';
import { buildReminders } from './reminders';
import { categorize, parseStatement } from './csv';
import { metroWeekly } from './locations';
import { cadenceDays, schedule, shortfallDay, track, weeklyPace, withWeeklyPace } from './tracker';
import type { Spend } from './types';

// Rows copied from CardFit_Experiment2_Dataset.xlsx (Spending + Backtest tabs).
const P01: Spend = { grocery: 4160, dining: 5080, transit: 1610, travel: 1960, online: 3050, bills: 2470, entertainment: 1990, other: 2560 };
const P11: Spend = { grocery: 1720, dining: 2080, transit: 1140, travel: 920, online: 1270, bills: 1360, entertainment: 310, other: 820 };

describe('engine matches the team spreadsheet', () => {
  it('P01 · transactor · C15 groceries & dining 4%', () => {
    const r = evaluateCard(getCard('C15'), P01, 0);
    expect(r.rewards).toBeCloseTo(506, 2);
    expect(r.year1).toBeCloseTo(711, 2);
    expect(r.year2).toBeCloseTo(411, 2);
  });
  it('P01 · C03 generic 2%', () => {
    expect(evaluateCard(getCard('C03'), P01, 0).year1).toBeCloseTo(657.6, 2);
  });
  it('P11 · revolver · C11 0% transfer 15 months', () => {
    const r = evaluateCard(getCard('C11'), P11, 1400);
    expect(r.year1).toBeCloseTo(250.4, 2);
    expect(r.year2).toBeCloseTo(-157.46, 2);
  });
  it('P11 · status quo on C01', () => {
    expect(statusQuo('C01', P11, 1400).year1).toBeCloseTo(-281.66, 2);
  });
  it('caps rewards at the max annual reward', () => {
    expect(evaluateCard(getCard('C06'), P01, 0).rewards).toBe(350);
  });
});

describe('tracker', () => {
  it('safe to spend subtracts only payments before payday', () => {
    const t = track({
      key: 't', name: 't', tag: '', checking: 449, daysToPayday: 12, carriedBalance: 0, currentCardId: 'C01',
      monthlySpend: { grocery: 0, dining: 0, transit: 0, travel: 0, online: 0, bills: 0, entertainment: 0, other: 0 },
      plans: [
        { id: 'a', provider: 'Klarna', item: '', amount: 76, dueInDays: 3, paymentsLeft: 2 },
        { id: 'b', provider: 'Affirm', item: '', amount: 110, dueInDays: 6, paymentsLeft: 8 },
        { id: 'c', provider: 'Afterpay', item: '', amount: 42.5, dueInDays: 9, paymentsLeft: 3 },
        { id: 'd', provider: 'Zip', item: '', amount: 99, dueInDays: 20, paymentsLeft: 1 },
      ],
    });
    expect(t.safeToSpend).toBeCloseTo(220.5, 2);
    expect(t.totalOwed).toBeCloseTo(76 * 2 + 110 * 8 + 42.5 * 3 + 99, 2);
  });
  it('after payday adds what lands to the cushion, and is the cushion without income', () => {
    const base = {
      key: 't', name: 't', tag: '', checking: 500, daysToPayday: 10, carriedBalance: 0, currentCardId: 'C01',
      monthlySpend: { grocery: 0, dining: 300, transit: 0, travel: 0, online: 0, bills: 0, entertainment: 0, other: 0 },
      plans: [{ id: 'a', provider: 'Klarna', item: '', amount: 100, dueInDays: 3, paymentsLeft: 2 }],
    };
    // 500 - 100 - 10/day * 10 = 300 cushion
    expect(track(base).afterPayday).toBeCloseTo(300, 6);
    expect(track({ ...base, income: { label: 'Pay', amount: 1100 } }).afterPayday).toBeCloseTo(1400, 6);
  });
});

describe('csv', () => {
  it('categorizes merchants', () => {
    expect(categorize("Trader Joe's #552")).toBe('grocery');
    expect(categorize('MTA OMNY')).toBe('transit');
    expect(categorize('Unknown shop')).toBe('other');
  });
  it('detects BNPL plans and the checking balance', () => {
    const csv = 'date,description,amount\n2026-11-28,balance,520\n2026-11-26,Klarna payment,38\n2026-11-20,Affirm payment,95\n2026-11-12,Whole Foods,88.75';
    const { profile } = parseStatement(csv);
    expect(profile.checking).toBe(520);
    expect(profile.plans.map((p) => p.provider).sort()).toEqual(['Affirm', 'Klarna']);
    expect(profile.monthlySpend.grocery).toBe(89);
  });
});

describe('calendar schedule', () => {
  const base = {
    key: 't', name: 'T', tag: '', checking: 300, daysToPayday: 10, carriedBalance: 0, currentCardId: 'C01',
    monthlySpend: { grocery: 0, dining: 300, transit: 0, travel: 0, online: 0, bills: 0, entertainment: 0, other: 0 },
    plans: [
      { id: 'a', provider: 'Affirm', item: 'Laptop', amount: 100, dueInDays: 2, paymentsLeft: 3 },
      { id: 'k', provider: 'Klarna', item: 'Shoes', amount: 50, dueInDays: 5, paymentsLeft: 2 },
    ],
  };
  it('projects every remaining installment on the provider cadence', () => {
    const s = schedule(base, new Date(2026, 0, 1));
    expect(cadenceDays('Affirm')).toBe(30);
    expect(s.map((x) => [x.provider, x.day, x.estimated])).toEqual([
      ['Affirm', 2, false], ['Klarna', 5, false], ['Klarna', 19, true], ['Affirm', 32, true], ['Affirm', 62, true],
    ]);
  });
  it('finds the first day the running balance goes negative', () => {
    // pace $10/day: day 2 → 300−20−100 = 180; day 5 → 300−50−150 = 100; day 10 → 0, never < 0
    expect(shortfallDay(base)).toBeNull();
    // day 5: 200 − 50 − 150 = 0; day 6: 200 − 60 − 150 = −10 → runs out on day 6.
    // By payday (day 10): 200 − 100 − 150 = −50, which equals −track().cushion.
    const tight = { ...base, checking: 200 };
    expect(shortfallDay(tight)).toEqual({ day: 6, shortBy: 50 });
    expect(shortfallDay(tight)?.shortBy).toBeCloseTo(-track(tight).cushion, 6);
  });
});

describe('real card catalog', () => {
  const monthly: Spend = { grocery: 260, dining: 320, transit: 90, travel: 40, online: 180, bills: 120, entertainment: 60, other: 130 };
  it('ranks every real card with finite numbers and keeps the flat-2% control', () => {
    const m = match(monthly, 1800, 'C01', 'twoYearAvg', { catalog: REAL_CATALOG, genericId: REAL_GENERIC_ID });
    expect(m.ranked).toHaveLength(REAL_CATALOG.length);
    for (const r of m.ranked) expect(Number.isFinite(r.twoYearAvg)).toBe(true);
    expect(m.generic.card.id).toBe(REAL_GENERIC_ID);
    expect(m.current.card.id).toBe('C01');
  });
  it('every real card cites an issuer URL and check date', () => {
    for (const c of REAL_CATALOG) {
      expect(c.source?.url).toMatch(/^https:\/\//);
      expect(c.source?.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('every real card has a saved issuer image', () => {
    for (const c of REAL_CATALOG) expect(c.source?.art).toMatch(/^\/cards\/R\d{2}\.(png|webp|avif)$/);
  });
  it('Cashback Match doubles year-1 rewards only', () => {
    const r = evaluateCard(REAL_CATALOG.find((c) => c.id === 'R01')!, Object.fromEntries(Object.entries(monthly).map(([k, v]) => [k, v * 12])) as Spend, 0);
    expect(r.bonus).toBeCloseTo(r.rewards, 6);
    expect(r.year1 - r.year2).toBeCloseTo(r.rewards, 6);
  });
});

describe('weekly pace input', () => {
  const p = {
    key: 'w', name: 'W', tag: '', checking: 500, daysToPayday: 10, carriedBalance: 0, currentCardId: 'C01',
    monthlySpend: { grocery: 200, dining: 300, transit: 60, travel: 0, online: 120, bills: 100, entertainment: 120, other: 50 },
    plans: [],
  };
  it('rescales day-to-day categories to the weekly figure and keeps the mix', () => {
    const s = withWeeklyPace(p, 210);
    expect(weeklyPace({ ...p, monthlySpend: s })).toBeCloseTo(210, 6);
    expect(s.dining / s.online).toBeCloseTo(300 / 120, 6);
    expect(s.grocery).toBe(200);
  });
});

describe('location baseline', () => {
  it('scales the under-25 weekly baseline by the metro price level', () => {
    expect(metroWeekly('us')).toBeCloseTo(10585 / 52, 6);
    expect(metroWeekly('nyc')).toBeCloseTo((10585 / 52) * 1.12563, 6);
    expect(metroWeekly('unknown')).toBeCloseTo(10585 / 52, 6);
  });
});

describe('v2 reminders', () => {
  const jimmy = {
    key: 'j', name: 'Jimmy', tag: '', checking: 449, daysToPayday: 12, carriedBalance: 0, currentCardId: 'C01',
    income: { label: 'RA pay', amount: 1100 },
    monthlySpend: { grocery: 260, dining: 320, transit: 90, travel: 40, online: 180, bills: 120, entertainment: 60, other: 130 },
    plans: [
      { id: 'j1', provider: 'Klarna', item: 'Sneakers', amount: 76, dueInDays: 3, paymentsLeft: 2 },
      { id: 'j2', provider: 'Affirm', item: 'Laptop', amount: 110, dueInDays: 6, paymentsLeft: 8 },
      { id: 'j3', provider: 'Afterpay', item: 'Jacket', amount: 42.5, dueInDays: 9, paymentsLeft: 3 },
    ],
  };
  const r = buildReminders(jimmy, new Date(2026, 11, 3));
  it('reminds 2 days before each next payment only, never on projected installments', () => {
    const due = r.filter((x) => x.kind === 'due');
    expect(due.map((x) => [x.id, x.sendDay])).toEqual([['due-j1', 1], ['due-j2', 4], ['due-j3', 7]]);
    expect(due[0].subject).toBe('Klarna $76 is due Sunday');
    expect(due[0].body).toContain('$373 left'); // 449 - 76, the PRD example
  });
  it('warns 3 days before the shortfall day, with the same gap as Home', () => {
    const dry = r.find((x) => x.kind === 'dry')!;
    expect(dry.sendDay).toBe(shortfallDay(jimmy)!.day - 3);
    expect(dry.body).toContain('$' + Math.round(-track(jimmy).cushion) + ' short');
  });
  it('sends a payday note on payday and never mentions cards or credit', () => {
    expect(r.find((x) => x.kind === 'payday')?.sendDay).toBe(12);
    for (const x of r) expect([x.subject, x.body, x.fixLabel, x.pushTitle, x.pushBody].join(' ')).not.toMatch(/card|credit|loan|apply/i);
  });
});
