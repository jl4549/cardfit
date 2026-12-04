import { useMemo, useState } from 'react';
import { addDays, schedule, shortfallDay, type ScheduledPayment } from '../engine/tracker';
import type { Profile } from '../engine/types';
import { shortDate, usd } from '../format';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Month view of every BNPL installment, payday and the first shortfall day.
 * Everything is derived from the profile: schedule() and shortfallDay() in the tracker.
 */
export function PaymentCalendar({ profile }: { profile: Profile }) {
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const payments = useMemo(() => schedule(profile, new Date(today)), [profile, today]);
  const short = useMemo(() => shortfallDay(profile), [profile]);
  const payday = addDays(today, profile.daysToPayday);
  const shortDate_ = short ? addDays(today, short.day) : null;

  const byDay = useMemo(() => {
    const m = new Map<string, ScheduledPayment[]>();
    for (const p of payments) m.set(dayKey(p.date), [...(m.get(dayKey(p.date)) ?? []), p]);
    return m;
  }, [payments]);

  const [offset, setOffset] = useState(0); // months from the current one
  const [picked, setPicked] = useState<Date>(() => payments[0]?.date ?? today);

  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array<null>(first.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1)),
  ];
  const monthLabel = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const monthTotal = payments.filter((p) => p.date.getMonth() === first.getMonth() && p.date.getFullYear() === first.getFullYear()).reduce((s, p) => s + p.amount, 0);

  const pickedList = byDay.get(dayKey(picked)) ?? [];
  const same = (a: Date | null, b: Date) => !!a && dayKey(a) === dayKey(b);

  return (
    <div className="k cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => setOffset((o) => o - 1)} disabled={offset <= 0} aria-label="Previous month">‹</button>
        <div>
          <b>{monthLabel}</b>
          <span className="small"> · {usd(monthTotal, 2)} due</span>
        </div>
        <button type="button" className="cal-nav" onClick={() => setOffset((o) => o + 1)} disabled={offset >= 3} aria-label="Next month">›</button>
      </div>

      <div className="cal-grid" role="grid" aria-label={`${monthLabel} payment calendar`}>
        {WEEKDAYS.map((w, i) => <span key={i} className="cal-wd" aria-hidden="true">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const list = byDay.get(dayKey(d)) ?? [];
          const cls = [
            'cal-day',
            same(today, d) && 'is-today',
            same(payday, d) && 'is-payday',
            same(shortDate_, d) && 'is-short',
            list.length > 0 && 'has-pay',
            list.length > 0 && list.every((p) => p.estimated) && 'is-est',
            same(picked, d) && 'is-picked',
          ].filter(Boolean).join(' ');
          const label = [
            shortDate(d),
            same(payday, d) && 'payday',
            same(shortDate_, d) && 'shortfall',
            list.length > 0 && `${list.length} payment${list.length > 1 ? 's' : ''}, ${usd(list.reduce((s, p) => s + p.amount, 0), 2)}`,
          ].filter(Boolean).join(', ');
          return (
            <button key={dayKey(d)} type="button" className={cls} onClick={() => setPicked(d)} aria-label={label} aria-pressed={same(picked, d)}>
              {d.getDate()}
              {list.length > 0 && <i aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="cal-legend" aria-hidden="true">
        <span><i className="lg-pay" />Payment</span>
        <span><i className="lg-est" />Estimated</span>
        <span><i className="lg-today">{today.getDate()}</i>Today</span>
        <span><i className="lg-payday" />Payday{profile.income ? ` (${profile.income.label} ${usd(profile.income.amount)})` : ''}</span>
        {short && <span><i className="lg-short" />Short</span>}
      </div>

      <div className="cal-detail">
        <div className="lab">{shortDate(picked)}{same(payday, picked) ? ' · payday' : ''}</div>
        {same(shortDate_, picked) && short && <div className="cal-warn">Checking runs dry today. About {usd(short.shortBy)} short by payday.</div>}
        {same(payday, picked) && (
          <div className="row">
            <span>{profile.income?.label ?? 'Payday'}</span>
            <b className="num pos">{profile.income ? `+${usd(profile.income.amount, 2)}` : 'Income'}</b>
          </div>
        )}
        {pickedList.length === 0 && !same(shortDate_, picked) && !same(payday, picked) && <div className="small">Nothing due.</div>}
        {pickedList.map((p) => (
          <div className="row" key={`${p.planId}-${p.day}`}>
            <span>{p.provider} · {p.item}{p.estimated && <span className="small"> · est.</span>}</span>
            <span className="num">{usd(p.amount, 2)}</span>
          </div>
        ))}
      </div>
      <p className="small cal-note">Later installments are estimated: Affirm monthly, other providers every 2 weeks.</p>
    </div>
  );
}

/** Figma "Cash-flow alert" banner, shown on Plans when a shortfall lands before payday. */
export function CashFlowAlert({ profile }: { profile: Profile }) {
  const short = shortfallDay(profile);
  if (!short) return null;
  const when = addDays(new Date(), short.day).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  return (
    <div className="k coral">
      <div className="lab">Cash-flow alert</div>
      <b>Checking runs dry on {when}.</b>
      <div className="small">About {usd(short.shortBy)} short by payday at your usual pace. It's marked on the calendar below. Moving a payment past payday fixes it.</div>
    </div>
  );
}
