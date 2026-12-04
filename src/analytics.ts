/**
 * v2 pilot analytics stub. Events land in localStorage so the team can read them during a
 * Wizard of Oz pilot; if a PostHog snippet is on the page, they are forwarded there too.
 * No amounts, emails or plan details are logged: event name, time and small counters only.
 */
export type EventName = 'onboarding_started' | 'setup_done' | 'first_number_seen' | 'reminder_optin' | 'fix_clicked';

export interface LoggedEvent {
  name: EventName;
  at: number;
  props?: Record<string, string | number | boolean>;
}

const KEY = 'cardfit-v2-events';

declare global {
  interface Window {
    posthog?: { capture: (name: string, props?: Record<string, unknown>) => void };
  }
}

export function readEvents(): LoggedEvent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as LoggedEvent[];
  } catch {
    return [];
  }
}

export function logEvent(name: EventName, props?: LoggedEvent['props']): void {
  const e: LoggedEvent = { name, at: Date.now(), props };
  try {
    localStorage.setItem(KEY, JSON.stringify([...readEvents(), e].slice(-500)));
  } catch {
    /* storage unavailable: analytics must never break the app */
  }
  window.posthog?.capture(name, props);
}

/** Seconds since the most recent onboarding_started, for the "time to first number" metric. */
export function secondsSinceStart(): number | undefined {
  const start = readEvents().filter((e) => e.name === 'onboarding_started').at(-1);
  return start ? Math.round((Date.now() - start.at) / 1000) : undefined;
}

/** True once first_number_seen was logged after the latest onboarding_started (log it once per run). */
export function firstNumberLogged(): boolean {
  const ev = readEvents();
  const start = ev.map((e) => e.name).lastIndexOf('onboarding_started');
  return ev.slice(start + 1).some((e) => e.name === 'first_number_seen');
}
