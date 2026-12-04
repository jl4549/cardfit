import { useEffect, useMemo, useState } from 'react';
import { buildReminders, type Reminder } from '../engine/reminders';
import { addDays } from '../engine/tracker';
import type { Profile } from '../engine/types';
import { logEvent } from '../analytics';
import type { ReminderPrefs, V2Tab } from './v2';

/**
 * Push banners for the v2 demo. The same reminders as the email previews (buildReminders), shown
 * the way a phone would show them on the day they go out. `day` is a simulated "days from today"
 * set by the timeline under the phone; the numbers on screen stay at today's values.
 */
const SHOW_MS = 6000;

const dayLabel = (day: number) =>
  day === 0 ? 'Today' : addDays(new Date(), day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

function alertsOn(profile: Profile, prefs: ReminderPrefs, day: number): Reminder[] {
  return buildReminders(profile).filter((r) => r.sendDay === day && prefs.kinds[r.kind]);
}

export function PushBanners({ profile, prefs, day, go }: { profile: Profile; prefs: ReminderPrefs; day: number; go: (t: V2Tab) => void }) {
  const [shown, setShown] = useState<Reminder[]>([]);

  // A new day delivers that day's alerts; they slide away on their own after a few seconds.
  useEffect(() => {
    const due = alertsOn(profile, prefs, day);
    setShown(due);
    if (due.length === 0) return;
    const t = window.setTimeout(() => setShown([]), SHOW_MS);
    return () => window.clearTimeout(t);
    // profile/prefs edits should not re-fire banners for the same day
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  if (shown.length === 0) return null;
  return (
    <div className="push-stack" role="status" aria-live="polite">
      {shown.slice(0, 2).map((r) => (
        <div className={`push ${r.kind}`} key={r.id}>
          <button type="button" className="push-main" onClick={() => {
            logEvent('fix_clicked', { kind: r.kind, source: 'push' });
            setShown((s) => s.filter((x) => x.id !== r.id));
            go(r.kind === 'due' ? 'reminders' : 'plans');
          }}>
            <span className="push-app"><i aria-hidden="true" />CardFit<small>now</small></span>
            <b>{r.pushTitle}</b>
            <span className="push-body">{r.pushBody}</span>
          </button>
          <button type="button" className="push-x" aria-label="Dismiss" onClick={() => setShown((s) => s.filter((x) => x.id !== r.id))}>×</button>
        </div>
      ))}
    </div>
  );
}

/** Presenter control under the phone: scrub or play the days until payday and watch alerts arrive. */
export function AlertTimeline({ profile, prefs, day, setDay }: { profile: Profile; prefs: ReminderPrefs; day: number; setDay: (d: number | ((d: number) => number)) => void }) {
  const max = Math.max(1, profile.daysToPayday);
  const [playing, setPlaying] = useState(false);
  const alertDays = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of buildReminders(profile)) if (prefs.kinds[r.kind] && r.sendDay <= max) m.set(r.sendDay, (m.get(r.sendDay) ?? 0) + 1);
    return m;
  }, [profile, prefs, max]);

  useEffect(() => {
    if (!playing) return;
    if (day >= max) { setPlaying(false); return; }
    // Linger on days that deliver something so the banner can be read.
    const t = window.setTimeout(() => setDay((d) => Math.min(max, d + 1)), alertDays.has(day) ? 2600 : 700);
    return () => window.clearTimeout(t);
  }, [playing, day, max, alertDays, setDay]);

  const n = alertDays.get(day) ?? 0;
  return (
    <section className="v2-w tl" aria-label="Preview alerts by date">
      <div className="tl-head">
        <b>Preview alerts</b>
        <span className="num">{dayLabel(day)} · {n === 0 ? 'no alerts' : `${n} alert${n > 1 ? 's' : ''}`}</span>
      </div>
      <div className="tl-track">
        <input type="range" min={0} max={max} step={1} value={day} aria-label="Simulated date"
          onChange={(e) => { setPlaying(false); setDay(Number(e.target.value)); }} />
        <div className="tl-ticks" aria-hidden="true">
          {[...alertDays.keys()].map((d) => <i key={d} style={{ left: `${(100 * d) / max}%` }} />)}
        </div>
      </div>
      <div className="tl-foot">
        <span>Today</span>
        <span>Payday {shortLabel(max)}</span>
      </div>
      <div className="tl-btns">
        <button type="button" onClick={() => { if (day >= max) setDay(0); setPlaying((p) => !p); }}>{playing ? 'Pause' : day >= max ? 'Replay' : 'Play'}</button>
        <button type="button" onClick={() => { setPlaying(false); setDay(0); }} disabled={day === 0}>Back to today</button>
      </div>
      <p className="tl-note">Drag or press Play to see each alert arrive. Amounts stay at today's values.</p>
    </section>
  );
}

const shortLabel = (day: number) => addDays(new Date(), day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
