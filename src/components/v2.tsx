import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { MatchResult } from '../engine/engine';
import { buildReminders, type Reminder, type ReminderKind } from '../engine/reminders';
import { addDays, shortfallDay, withWeeklyPace, type TrackerResult } from '../engine/tracker';
import { DEFAULT_METRO, METROS, metroWeekly } from '../engine/locations';
import type { BnplPlan, Profile } from '../engine/types';
import { firstNumberLogged, logEvent, secondsSinceStart } from '../analytics';
import { shortDate, usd } from '../format';
import { PaymentCalendar } from './calendar';
import { Spending, WhyCard, type Tab } from './screens';
import { AlertTimeline, PushBanners } from './push';

/**
 * CardFit v2: tracker first (see the v2 PRD). Build → See → Act.
 * Home is a set of widgets (from the team's Figma Make dashboard) instead of text rows,
 * and a Reminders tab replaces Join: the email sign-up is now the reminder opt-in.
 */
export type V2Tab = 'home' | 'plans' | 'reminders' | 'card' | 'spend';

const V2_TABS: [V2Tab, string][] = [
  ['home', 'Home'],
  ['plans', 'Plans'],
  ['reminders', 'Reminders'],
  ['card', 'Card'],
  ['spend', 'Spending'],
];

interface V2Props {
  profile: Profile;
  m: MatchResult;
  t: TrackerResult;
  tab: V2Tab;
  go: (tab: V2Tab) => void;
  setProfile: (fn: (p: Profile) => Profile) => void;
  prefs: ReminderPrefs;
  setPrefs: (p: ReminderPrefs) => void;
  /** Simulated days from today, for push-banner previews (0 = today). */
  day: number;
  setDay: (d: number | ((d: number) => number)) => void;
}

/* ---------- Reminder preferences (browser only, like the rest of the demo) ---------- */

export interface ReminderPrefs {
  email: string;
  consent: boolean;
  kinds: Record<ReminderKind, boolean>;
}

const PREFS_KEY = 'cardfit-v2-reminders';
export const DEFAULT_PREFS: ReminderPrefs = { email: '', consent: false, kinds: { due: true, dry: true, payday: true } };

export function loadPrefs(): ReminderPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}
export function savePrefs(p: ReminderPrefs): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}

const optedIn = (p: ReminderPrefs) => p.consent && p.email.length > 0;

/* ---------- Small shared pieces ---------- */

const AVATAR: Record<string, string> = { klarna: '#ffc8d6', affirm: '#c9e4ff', afterpay: '#d9f26b', zip: '#e8eadd' };
function Avatar({ provider }: { provider: string }) {
  const key = provider.toLowerCase().split(' ')[0];
  const letters = key === 'affirm' ? 'AF' : provider.slice(0, 1).toUpperCase();
  return <span className="v2-av" style={{ background: AVATAR[key] ?? '#e8eadd' }} aria-hidden="true">{letters}</span>;
}

function Widget({ eyebrow, title, aside, children, className = '' }: { eyebrow?: string; title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`v2-w ${className}`}>
      {(eyebrow || title || aside) && (
        <header className="v2-wh">
          <div>
            {eyebrow && <div className="v2-eb">{eyebrow}</div>}
            {title && <h3>{title}</h3>}
          </div>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

const todayLabel = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const weekdayDate = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** Opens a provider site, or a CardFit screen for reminders without one. Logs fix_clicked either way. */
function FixButton({ r, go, quiet = false }: { r: Reminder; go: (t: V2Tab) => void; quiet?: boolean }) {
  const log = () => logEvent('fix_clicked', { kind: r.kind });
  const cls = quiet ? 'v2-link' : 'v2-fix';
  return r.fixUrl ? (
    <a className={cls} href={r.fixUrl} target="_blank" rel="noreferrer" onClick={log}>{r.fixLabel} <ArrowIcon /></a>
  ) : (
    <button className={cls} type="button" onClick={() => { log(); go('plans'); }}>{r.fixLabel} <ArrowIcon /></button>
  );
}

/* ---------- Onboarding step 3: payday ---------- */

type SpendStyle = 'home' | 'mix' | 'out';
/** k scales the metro's typical day-to-day pace (dining, fun, online, transit). */
const SPEND_STYLES: { key: SpendStyle; label: string; k: number }[] = [
  { key: 'home', label: 'Mostly cook at home', k: 0.5 },
  { key: 'mix', label: 'A mix', k: 1 },
  { key: 'out', label: 'Eat out a lot', k: 1.6 },
];

export function PaydaySetup({ profile, onBack, onDone }: { profile: Profile; onBack: () => void; onDone: (p: Pick<Profile, 'daysToPayday' | 'checking' | 'income' | 'monthlySpend'>) => void }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // People can't name a weekly figure, but they know where they live and how. The metro sets a
  // typical level from public data; each style scales it, and the amount is shown so it stays honest.
  const [metro, setMetro] = useState(DEFAULT_METRO);
  const base = metroWeekly(metro);
  const styles = SPEND_STYLES.map((s) => ({ ...s, weekly: base * s.k }));
  const [style, setStyle] = useState<SpendStyle>('mix');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const [y, mo, d] = String(f.get('payday')).split('-').map(Number);
    const days = Math.max(1, Math.round((new Date(y, mo - 1, d).getTime() - today.getTime()) / 86_400_000));
    onDone({
      daysToPayday: days,
      checking: Math.max(0, Number(f.get('checking')) || 0),
      income: { label: String(f.get('label')).trim() || 'Pay', amount: Math.max(0, Number(f.get('amount')) || 0) },
      monthlySpend: withWeeklyPace(profile, styles.find((s) => s.key === style)!.weekly),
    });
  };
  return (
    <form className="ob ob-link v2-setup" onSubmit={submit}>
      <div className="ob-nav">
        <button className="ob-back" type="button" onClick={onBack} aria-label="Back"><ArrowIcon left /></button>
        <span className="ob-eyebrow">Step 3 of 3</span>
        <span aria-hidden="true" />
      </div>
      <h2 className="ob-h">When does money land?</h2>
      <p className="ob-sub">Your number counts down to payday. A few quick questions, then you're in.</p>

      <label className="v2-field">
        <span>Next payday</span>
        <input name="payday" type="date" required min={iso(addDays(today, 1))} defaultValue={iso(addDays(today, profile.daysToPayday))} />
      </label>
      <div className="v2-pair">
        <label className="v2-field">
          <span>What lands</span>
          <input name="label" type="text" maxLength={24} placeholder="RA pay" defaultValue={profile.income?.label ?? ''} />
        </label>
        <label className="v2-field">
          <span>Amount</span>
          <i className="v2-money"><input name="amount" type="number" min={0} step={1} inputMode="decimal" placeholder="1,100" defaultValue={profile.income?.amount ?? ''} /></i>
        </label>
      </div>
      <label className="v2-field">
        <span>In checking now</span>
        <i className="v2-money"><input name="checking" type="number" min={0} step={0.01} required inputMode="decimal" defaultValue={profile.checking} /></i>
      </label>
      <label className="v2-field v2-loc">
        <span>Where do you live?</span>
        <select name="metro" value={metro} onChange={(e) => setMetro(e.target.value)}>
          {METROS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
      </label>
      <fieldset className="v2-styles">
        <legend>How do you usually spend?</legend>
        {styles.map((s) => (
          <label key={s.key} className="v2-style">
            <input type="radio" name="style" value={s.key} checked={style === s.key} onChange={() => setStyle(s.key)} />
            <span className="v2-dot" aria-hidden="true" />
            <b>{s.label}</b>
            <small className="num">~{usd(Math.round(s.weekly / 5) * 5)}/wk</small>
          </label>
        ))}
      </fieldset>
      <p className="v2-hint">Typical for {METROS.find((x) => x.key === metro)!.label.replace(' (US average)', '')}, from U.S. government survey and price data. An estimate, not your spending.</p>

      <div className="ob-note">
        <LockIcon />
        <span>Stays in this browser. No bank login, ever.</span>
      </div>
      <button className="ob-cta" type="submit">Show my number <ArrowIcon /></button>
    </form>
  );
}

/* ---------- Home ---------- */

export function V2Home({ profile, m, t, go, prefs, day }: V2Props) {
  useEffect(() => {
    if (firstNumberLogged()) return;
    const s = secondsSinceStart();
    logEvent('first_number_seen', s === undefined ? undefined : { seconds: s });
  }, []);

  const payday = addDays(new Date(), profile.daysToPayday);
  const short = shortfallDay(profile);
  const reminders = useMemo(() => buildReminders(profile), [profile]);
  const next = reminders.find((r) => prefs.kinds[r.kind]);
  const upcoming = t.plans.slice(0, 4);

  return (
    <>
      <div className="v2-date">{day > 0 ? `Previewing ${addDays(new Date(), day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · amounts as of today` : todayLabel()}</div>
      <h2 className="v2-h">Your money, clearly in view.</h2>

      <section className="v2-snap" aria-label="Safe to spend">
        <div className="v2-snap-top">
          <div className="v2-eb light">Safe to spend until {shortDate(payday)}</div>
          <div className="v2-big num">{usd(t.safeToSpend, 2)}</div>
          <div className="v2-mini">
            <div><span>Checking</span><b className="num">{usd(profile.checking, 2)}</b></div>
            <div><span>Due before payday</span><b className="num">{usd(t.dueBeforePayday, 2)}</b></div>
            {profile.income && (
              <div title={`About ${usd(t.cushion)} left at payday, plus ${usd(profile.income.amount)} of ${profile.income.label}`}>
                <span>After payday</span><b className="num">≈ {usd(t.afterPayday)}</b>
              </div>
            )}
          </div>
        </div>
        {short ? (
          <button type="button" className="v2-band coral" onClick={() => go('plans')}>
            <span><b>Runs dry {shortDate(addDays(new Date(), short.day))}</b><small>about {usd(short.shortBy)} short of payday</small></span>
            <ArrowIcon />
          </button>
        ) : (
          <div className="v2-band lime">
            <span><b>On track</b><small>about {usd(t.cushion)} to spare at payday</small></span>
          </div>
        )}
      </section>

      <div className="v2-kpis">
        <div className="v2-kpi"><span>Payday</span><b className="num">{shortDate(payday)}</b>{profile.income && <small className="num">{profile.income.label} +{usd(profile.income.amount)}</small>}</div>
        <div className="v2-kpi"><span>Plans</span><b className="num">{t.plans.length}</b><small>{t.beforePayday.length} before payday</small></div>
        <div className="v2-kpi"><span>Still owed</span><b className="num">{usd(t.totalOwed, 2)}</b><small>all plans</small></div>
      </div>

      <Widget eyebrow="BNPL tracker" title="Upcoming payments" aside={<span className="v2-tag">{t.beforePayday.length} before payday</span>}>
        <ul className="v2-list">
          {upcoming.map((p) => (
            <li key={p.id} className={p.dueInDays < day ? 'gone' : p.dueInDays > profile.daysToPayday ? 'after' : ''}>
              <Avatar provider={p.provider} />
              <span className="v2-li-main"><b>{p.provider}</b><small>{p.dueInDays < day ? `Went out ${shortDate(p.date)}` : `Due ${shortDate(p.date)}`}{p.dueInDays >= day && p.dueInDays > profile.daysToPayday ? ' · after payday' : ''}</small></span>
              <b className="num">{usd(p.amount, 2)}</b>
            </li>
          ))}
          {upcoming.length === 0 && <li className="v2-empty">No plans yet.</li>}
        </ul>
        <button className="v2-ghost" type="button" onClick={() => go('plans')}><PlusIcon /> Track another payment</button>
      </Widget>

      <Widget eyebrow={optedIn(prefs) && next ? `Next reminder · ${weekdayDate(next.sendOn)}` : 'Reminders'} className="v2-rem"
        aside={<span className="v2-ic"><BellIcon /></span>}>
        {next ? (
          <>
            <b className="v2-subj">{next.subject}</b>
            <p className="v2-body">{next.body}</p>
            {optedIn(prefs)
              ? <FixButton r={next} go={go} />
              : <button className="v2-fix" type="button" onClick={() => go('reminders')}>Get this by email <ArrowIcon /></button>}
          </>
        ) : (
          <p className="v2-body">Nothing to remind you about before payday.</p>
        )}
      </Widget>

      <Widget eyebrow="Smart match" className="v2-match">
        {m.saving > 50 ? (
          <>
            <p className="v2-save"><b className="num">+{usd(m.saving)}</b><span>a year, est.</span></p>
            <p className="v2-switch">if you switch to <b>{m.pick.card.name}</b></p>
            <p className="v2-body">Vs. your current card ({m.current.card.name}), after fees and interest, averaged over 2 years. Assumed card terms; approval is up to the issuer.</p>
          </>
        ) : (
          <>
            <b className="v2-subj">Your card already fits</b>
            <p className="v2-body">No card we track beats it by more than $50 a year for your spending. Based on assumed card terms.</p>
          </>
        )}
        <button className="v2-link" type="button" onClick={() => go('card')}>See why it matches <ArrowIcon /></button>
      </Widget>
    </>
  );
}

/* ---------- Plans ---------- */

const PROVIDERS = ['Klarna', 'Affirm', 'Afterpay', 'Zip', 'PayPal Pay in 4'];

export function V2Plans({ profile, t, setProfile }: V2Props) {
  const setPlans = (fn: (plans: BnplPlan[]) => BnplPlan[]) => setProfile((p) => ({ ...p, plans: fn(p.plans) }));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [open, setOpen] = useState(false);
  const short = shortfallDay(profile);

  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const [y, mo, d] = String(f.get('due')).split('-').map(Number);
    const dueInDays = Math.max(0, Math.round((new Date(y, mo - 1, d).getTime() - today.getTime()) / 86_400_000));
    setPlans((plans) => [...plans, {
      id: crypto.randomUUID(),
      provider: String(f.get('provider')),
      item: String(f.get('item')).trim() || 'Added by you',
      amount: Math.max(0, Number(f.get('amount')) || 0),
      dueInDays,
      paymentsLeft: Math.max(1, Math.round(Number(f.get('left')) || 1)),
    }]);
    e.currentTarget.reset();
    setOpen(false);
  };

  return (
    <>
      <h2 className="v2-h">Plans</h2>
      <div className="v2-kpis two">
        <div className="v2-kpi dark"><span>Due before payday</span><b className="num">{usd(t.dueBeforePayday, 2)}</b></div>
        <div className="v2-kpi"><span>Still owed</span><b className="num">{usd(t.totalOwed, 2)}</b></div>
      </div>
      {short && (
        <div className="v2-band coral v2-alone" role="status">
          <span><b>Runs dry {shortDate(addDays(new Date(), short.day))}</b><small>{usd(short.shortBy)} short · move a payment past payday</small></span>
        </div>
      )}
      <PaymentCalendar profile={profile} />

      <Widget eyebrow={`${t.plans.length} plan${t.plans.length === 1 ? '' : 's'}`} title="Your plans">
        <ul className="v2-list edit">
          {t.plans.map((p) => (
            <li key={p.id}>
              <Avatar provider={p.provider} />
              <span className="v2-li-main"><b>{p.provider}</b><small className="v2-meta"><span className="num">{shortDate(p.date)} · {p.paymentsLeft} left</span><span className="desc">&nbsp;· {p.item}</span></small></span>
              <label className="v2-amt">
                <span className="sr">{p.provider} payment amount</span>
                <i className="v2-money"><input type="number" min={0} step={0.01} inputMode="decimal" defaultValue={p.amount.toFixed(2)}
                  onBlur={(e) => { e.currentTarget.value = (parseFloat(e.currentTarget.value) || 0).toFixed(2); }}
                  onChange={(e) => setPlans((plans) => plans.map((x) => (x.id === p.id ? { ...x, amount: Math.max(0, parseFloat(e.target.value) || 0) } : x)))} /></i>
              </label>
              <button className="x" type="button" aria-label={`Remove ${p.provider} plan`} onClick={() => setPlans((plans) => plans.filter((x) => x.id !== p.id))}>×</button>
            </li>
          ))}
        </ul>
        {!open && <button className="v2-ghost" type="button" onClick={() => setOpen(true)}><PlusIcon /> Add a plan</button>}
        {open && (
          <form className="v2-add" onSubmit={add}>
            <div className="v2-pair">
              <label className="v2-field"><span>Provider</span>
                <select name="provider">{PROVIDERS.map((p) => <option key={p}>{p}</option>)}</select>
              </label>
              <label className="v2-field"><span>For</span><input name="item" type="text" maxLength={24} placeholder="Headphones" /></label>
            </div>
            <div className="v2-pair three">
              <label className="v2-field"><span>Each payment</span><i className="v2-money"><input name="amount" type="number" min={1} step={0.01} required placeholder="0.00" inputMode="decimal" /></i></label>
              <label className="v2-field"><span>Next due</span><input name="due" type="date" required min={iso(today)} defaultValue={iso(addDays(today, 14))} /></label>
              <label className="v2-field"><span>Left</span><input name="left" type="number" min={1} max={48} required defaultValue={4} /></label>
            </div>
            <div className="v2-pair">
              <button className="v2-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
              <button className="v2-solid" type="submit">Add plan</button>
            </div>
          </form>
        )}
      </Widget>
    </>
  );
}

/* ---------- Reminders ---------- */

const KIND_COPY: Record<ReminderKind, [string, string]> = {
  due: ['Due soon', '2 days before each payment'],
  dry: ['Runs dry', '3 days before checking runs out'],
  payday: ['Payday', 'The morning your pay lands'],
};

export function V2Reminders({ profile, go, prefs, setPrefs, day, setDay }: V2Props) {
  const reminders = useMemo(() => buildReminders(profile), [profile]);
  const shown = reminders.filter((r) => prefs.kinds[r.kind]);
  const [editing, setEditing] = useState(!optedIn(prefs));
  const [copied, setCopied] = useState('');

  const optIn = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = { ...prefs, email: String(f.get('email')).trim(), consent: f.get('consent') === 'on' };
    setPrefs(next);
    setEditing(false);
    logEvent('reminder_optin', { due: next.kinds.due, dry: next.kinds.dry, payday: next.kinds.payday });
  };

  const copyLog = async () => {
    const rows = [['send_on', 'to', 'kind', 'subject', 'body', 'fix_url']];
    for (const r of shown) rows.push([r.sendOn.toISOString().slice(0, 10), prefs.email, r.kind, r.subject, r.body, r.fixUrl ?? 'cardfit:plans']);
    const csv = rows.map((row) => row.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n');
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(`Copied ${shown.length} row${shown.length === 1 ? '' : 's'}.`);
    } catch {
      setCopied('Copy failed. Your browser blocked the clipboard.');
    }
  };

  return (
    <>
      <h2 className="v2-h">Reminders</h2>

      {editing ? (
        <form className="v2-w v2-optin" onSubmit={optIn}>
          <span className="v2-ic big"><BellIcon /></span>
          <h3>Hear about it before it bounces.</h3>
          <p className="v2-body">An email two days ahead, with one link to fix it. Never a card offer.</p>
          <label className="v2-field">
            <span>Email</span>
            <input name="email" type="email" required autoComplete="email" placeholder="you@school.edu" defaultValue={prefs.email} />
          </label>
          <label className="v2-check">
            <input name="consent" type="checkbox" required defaultChecked={prefs.consent} />
            <span>Email me payment reminders. Emails show amounts and dates only. I can turn them off anytime.</span>
          </label>
          <button className="v2-solid" type="submit">Turn on reminders</button>
        </form>
      ) : (
        <div className="v2-on">
          <span className="v2-on-dot" aria-hidden="true" /><span className="v2-li-main"><b>Reminders on</b><small>{prefs.email}</small></span>
          <button type="button" onClick={() => setEditing(true)}>Change</button>
        </div>
      )}

      <Widget eyebrow="What we send">
        {(Object.keys(KIND_COPY) as ReminderKind[]).map((k) => (
          <label className="v2-switch" key={k}>
            <span><b>{KIND_COPY[k][0]}</b><small>{KIND_COPY[k][1]}</small></span>
            <input type="checkbox" role="switch" checked={prefs.kinds[k]} onChange={() => setPrefs({ ...prefs, kinds: { ...prefs.kinds, [k]: !prefs.kinds[k] } })} />
            <i aria-hidden="true" />
          </label>
        ))}
      </Widget>

      <AlertTimeline profile={profile} prefs={prefs} day={day} setDay={setDay} />

      <div className="v2-eb section">Coming up</div>
      {shown.map((r, i) => (
        <article key={r.id} className={`v2-mail ${r.kind}`}>
          <div className="v2-mail-top"><span className="v2-tag">{KIND_COPY[r.kind][0]}</span><small className="num">{r.sendDay === 0 ? 'Today' : weekdayDate(r.sendOn)}</small></div>
          <b className="v2-subj">{r.subject}</b>
          <p className="v2-body">{r.body}</p>
          <FixButton r={r} go={go} quiet={i > 0} />
        </article>
      ))}
      {shown.length === 0 && <p className="v2-body">Nothing scheduled before payday.</p>}

      <details className="v2-pilot">
        <summary>For the pilot team</summary>
        <p className="v2-body">During the 3-week pilot the team sends these emails by hand. Copy the log, then send each row on its date.</p>
        <button className="v2-ghost" type="button" disabled={!optedIn(prefs) || shown.length === 0} onClick={copyLog}>Copy sending log (CSV)</button>
        <p className="v2-body" role="status">{copied}</p>
      </details>
    </>
  );
}

/* ---------- The v2 phone ---------- */

export function V2Screens(props: V2Props) {
  const { tab, go } = props;
  // WhyCard and Spending come from v1; map their navigation onto v2 tabs (Join → Reminders).
  const v1go = (t: Tab) => go(t === 'join' ? 'reminders' : t === 'spend' ? 'spend' : t === 'card' ? 'card' : t === 'plans' ? 'plans' : 'home');
  return (
    <>
      <PushBanners profile={props.profile} prefs={props.prefs} day={props.day} go={go} />
      {/* key: each tab opens scrolled to the top */}
      <div className="view v2" key={tab}>
        {tab === 'home' && <V2Home {...props} />}
        {tab === 'plans' && <V2Plans {...props} />}
        {tab === 'reminders' && <V2Reminders {...props} />}
        {tab === 'card' && <WhyCard profile={props.profile} m={props.m} t={props.t} go={v1go} showArt />}
        {tab === 'spend' && <Spending profile={props.profile} m={props.m} t={props.t} go={v1go} />}
      </div>
      <nav className="tabs" role="tablist" aria-label="v2 sections">
        {V2_TABS.map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => go(k)}>
            <i />{label}
          </button>
        ))}
      </nav>
    </>
  );
}

/* ---------- Icons ---------- */

function ArrowIcon({ left = false }: { left?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={left ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
function PlusIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}
function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16zM10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
