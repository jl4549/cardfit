import { describe, expect, it } from 'vitest';
import { getCard } from './catalog';
import { evaluateCard, statusQuo } from './engine';
import { categorize, parseStatement } from './csv';
import { track } from './tracker';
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
