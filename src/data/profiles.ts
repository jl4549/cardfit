import type { Profile } from '../engine/types';

/** Sample demo users (not real people). */
export const PROFILES: Profile[] = [
  {
    key: 'jimmy',
    name: 'Jimmy',
    tag: 'Student · carries a balance',
    checking: 449,
    daysToPayday: 12,
    income: { label: 'RA pay', amount: 1100 },
    carriedBalance: 1800,
    currentCardId: 'C01',
    monthlySpend: { grocery: 260, dining: 320, transit: 90, travel: 40, online: 180, bills: 120, entertainment: 60, other: 130 },
    plans: [
      { id: 'j1', provider: 'Klarna', item: 'Sneakers', amount: 76, dueInDays: 3, paymentsLeft: 2 },
      { id: 'j2', provider: 'Affirm', item: 'Laptop', amount: 110, dueInDays: 6, paymentsLeft: 8 },
      { id: 'j3', provider: 'Afterpay', item: 'Jacket', amount: 42.5, dueInDays: 9, paymentsLeft: 3 },
    ],
  },
  {
    key: 'sofia',
    name: 'Sofia',
    tag: 'First job · pays in full',
    checking: 1900,
    daysToPayday: 5,
    income: { label: 'Paycheck', amount: 2150 },
    carriedBalance: 0,
    currentCardId: 'C02',
    monthlySpend: { grocery: 450, dining: 380, transit: 150, travel: 120, online: 240, bills: 200, entertainment: 90, other: 220 },
    plans: [
      { id: 'm1', provider: 'Affirm', item: 'Desk chair', amount: 64, dueInDays: 4, paymentsLeft: 5 },
      { id: 'm2', provider: 'Klarna', item: 'Concert tickets', amount: 55, dueInDays: 11, paymentsLeft: 2 },
    ],
  },
];
