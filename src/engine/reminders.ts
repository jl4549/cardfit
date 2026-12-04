import { addDays, schedule, shortfallDay } from './tracker';
import type { Profile } from './types';

/**
 * v2 payday-aware reminders (PRD: "Act" step). Pure: profile in, reminder list out.
 * Rules from the PRD:
 *  - Due soon: 2 days before each plan's NEXT payment only. Projected later installments
 *    never trigger a reminder, because a wrong date costs more trust than a right one earns.
 *  - Runs dry: 3 days before the projected shortfall day.
 *  - Payday: on payday morning, when the profile knows what lands.
 *  - No reminder ever offers a card or credit.
 */
export type ReminderKind = 'due' | 'dry' | 'payday';

export interface Reminder {
  id: string;
  kind: ReminderKind;
  /** Days from today the reminder goes out (0 = today). */
  sendDay: number;
  sendOn: Date;
  subject: string;
  body: string;
  fixLabel: string;
  /** Shorter wording for a phone push banner (one title line, one body line). */
  pushTitle: string;
  pushBody: string;
  /** Provider site for a payment fix; undefined = open the CardFit calendar. */
  fixUrl?: string;
}

export const DUE_LEAD_DAYS = 2;
export const DRY_LEAD_DAYS = 3;

/** Provider home pages. v2 links out; it never claims a payment can be moved. */
const PROVIDER_URL: Record<string, string> = {
  klarna: 'https://www.klarna.com/us/',
  affirm: 'https://www.affirm.com/',
  afterpay: 'https://www.afterpay.com/en-US',
  zip: 'https://zip.co/us',
};
export const providerUrl = (provider: string): string | undefined =>
  PROVIDER_URL[provider.toLowerCase().split(' ')[0]];

const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const weekday = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long' });
const money2 = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthDay = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function buildReminders(p: Profile, today = new Date()): Reminder[] {
  today.setHours(0, 0, 0, 0);
  const out: Reminder[] = [];
  const next = schedule(p, new Date(today)).filter((x) => !x.estimated);

  for (const pay of next) {
    // Checking after every confirmed payment up to and including this one (no spending pace:
    // the "left" figure is what the payments alone leave, as in the PRD copy example).
    const left = p.checking - next.filter((x) => x.day <= pay.day).reduce((s, x) => s + x.amount, 0);
    const sendDay = Math.max(0, pay.day - DUE_LEAD_DAYS);
    out.push({
      id: `due-${pay.planId}`,
      kind: 'due',
      sendDay,
      sendOn: addDays(today, sendDay),
      subject: `${pay.provider} ${money(pay.amount)} is due ${pay.day === 0 ? 'today' : weekday(pay.date)}`,
      body: left >= 0
        ? `You'll have ${money(left)} left in checking after it goes out.`
        : `Checking may be ${money(-left)} short when it goes out.`,
      fixLabel: `Open ${pay.provider}`,
      pushTitle: `${pay.provider} ${money2(pay.amount)} due ${pay.day === 0 ? 'today' : monthDay(pay.date)}`,
      pushBody: left >= 0 ? `${money2(left)} left in checking after it goes out` : `${money2(-left)} short when it goes out`,
      fixUrl: providerUrl(pay.provider),
    });
  }

  const short = shortfallDay(p);
  if (short) {
    const dryOn = addDays(today, short.day);
    const sendDay = Math.max(0, short.day - DRY_LEAD_DAYS);
    out.push({
      id: 'dry',
      kind: 'dry',
      sendDay,
      sendOn: addDays(today, sendDay),
      subject: `Checking may run dry ${monthDay(dryOn)}`,
      body: `At your usual pace you'd be about ${money(Math.round(short.shortBy))} short of payday. Moving one payment past payday fixes it.`,
      fixLabel: 'See which payment to move',
      pushTitle: `Runs dry ${monthDay(dryOn)}`,
      pushBody: `${money2(short.shortBy)} short · move one payment past payday`,
    });
  }

  if (p.income && p.daysToPayday >= 0) {
    out.push({
      id: 'payday',
      kind: 'payday',
      sendDay: p.daysToPayday,
      sendOn: addDays(today, p.daysToPayday),
      subject: `${p.income.label} landed: ${money(p.income.amount)}`,
      body: "Here's what's due before your next payday.",
      fixLabel: 'Open the calendar',
      pushTitle: `${p.income.label} landed: ${money2(p.income.amount)}`,
      pushBody: "See what's due before your next payday",
    });
  }

  return out.sort((a, b) => a.sendDay - b.sendDay || a.kind.localeCompare(b.kind));
}
