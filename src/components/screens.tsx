import { useState, type FormEvent } from 'react';
import type { MatchResult } from '../engine/engine';
import type { TrackerResult } from '../engine/tracker';
import { CATEGORIES, CATEGORY_LABEL, type BnplPlan, type Profile } from '../engine/types';
import { addDays } from '../engine/tracker';
import { shortDate, usd } from '../format';
import { CashFlowAlert, PaymentCalendar } from './calendar';

export type Tab = 'home' | 'plans' | 'card' | 'spend' | 'join';

interface ScreenProps {
  profile: Profile;
  m: MatchResult;
  t: TrackerResult;
  go: (tab: Tab) => void;
}

export function Home({ profile, m, t, go }: ScreenProps) {
  const payday = shortDate(addDays(new Date(), profile.daysToPayday));
  const last = t.beforePayday.at(-1);
  return (
    <>
      <div className="brand">CardFit</div>
      <h2 className="h">Your money, clearly in view.</h2>
      <div className="k dark">
        <div className="lab">Safe to spend until payday ({payday})</div>
        <div className="big num">{usd(t.safeToSpend, 2)}</div>
        <div className="row"><span>In checking</span><span className="num">{usd(profile.checking, 2)}</span></div>
        <div className="row">
          <span>{t.beforePayday.length} BNPL payment{t.beforePayday.length === 1 ? '' : 's'} before payday</span>
          <span className="num">−{usd(t.dueBeforePayday, 2)}</span>
        </div>
      </div>
      {t.cushion < 0 ? (
        <div className="k coral">
          <div className="lab">Warned, not fined</div>
          <b>About {usd(-t.cushion)} short before payday.</b>
          <div className="small">
            At your usual pace ({usd(t.paceUntilPayday)} until {payday}), your next autopay could bounce. Move{' '}
            {last?.provider ?? 'a plan'} past payday, or spend {usd(-t.cushion / profile.daysToPayday)} less a day.
          </div>
        </div>
      ) : (
        <div className="k lime">
          <div className="lab">On track</div>
          <b>You'll reach payday with about {usd(t.cushion)} to spare.</b>
        </div>
      )}
      <div className="k">
        <div className="row"><b>BNPL tracker</b><span className="pill">{t.plans.length} plans</span></div>
        {t.plans.map((p) => (
          <div className="row" key={p.id}>
            <span>{p.provider} · {shortDate(p.date)}</span>
            <span className="num">{usd(p.amount, 2)}</span>
          </div>
        ))}
        <div className="row"><span>Total still owed</span><b className="num">{usd(t.totalOwed, 2)}</b></div>
      </div>
      <div className="k">
        <div className="row">
          <b>Smart match</b>
          <span className="pill">{m.saving > 0 ? `+${usd(m.saving)}/yr` : 'No switch'}</span>
        </div>
        <div className="small">
          {m.saving > 50 ? <>We found a card that fits how you spend: <b>{m.pick.card.name}</b>.</> : "Your current card already fits. We won't push a new one."}
        </div>
        <button className="cta" type="button" onClick={() => go('card')}>See why</button>
      </div>
    </>
  );
}

interface PlansProps extends ScreenProps {
  setPlans: (plans: BnplPlan[]) => void;
}

export function Plans({ profile, t, setPlans }: PlansProps) {
  const update = (id: string, amount: number) =>
    setPlans(profile.plans.map((p) => (p.id === id ? { ...p, amount } : p)));
  const remove = (id: string) => setPlans(profile.plans.filter((p) => p.id !== id));
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPlans([
      ...profile.plans,
      { id: crypto.randomUUID(), provider: String(f.get('provider')), item: 'Added by you', amount: Number(f.get('amount')), dueInDays: Number(f.get('due')), paymentsLeft: 4 },
    ]);
    e.currentTarget.reset();
  };
  return (
    <>
      <h2 className="h">Your BNPL plans</h2>
      <div className="k dark">
        <div className="lab">Due before payday</div>
        <div className="big num">{usd(t.dueBeforePayday, 2)}</div>
        <div className="small">{usd(t.totalOwed, 2)} owed across {t.plans.length} plans in total</div>
      </div>
      <CashFlowAlert profile={profile} />
      <PaymentCalendar profile={profile} />
      {t.plans.map((p) => (
        <div className="k plan" key={p.id}>
          <div className="row">
            <b>{p.provider}</b>
            <button className="x" type="button" onClick={() => remove(p.id)} aria-label={`Remove ${p.provider} plan`}>×</button>
          </div>
          <div className="row">
            <span className="small">{p.item} · next {shortDate(p.date)} · {p.paymentsLeft} left</span>
            <label>
              <span className="small">$ </span>
              <input type="number" min={0} step={0.5} value={p.amount} aria-label={`${p.provider} payment amount`}
                onChange={(e) => update(p.id, Math.max(0, parseFloat(e.target.value) || 0))} />
            </label>
          </div>
          <div className="bar"><b style={{ width: `${Math.min(100, (100 * p.dueInDays) / 30)}%` }} /></div>
        </div>
      ))}
      <form className="add k" onSubmit={add}>
        <b>Add a plan</b>
        <select name="provider" aria-label="Provider">
          {['Klarna', 'Affirm', 'Afterpay', 'Zip', 'PayPal Pay in 4'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <input name="amount" type="number" min={1} step={0.5} placeholder="$ amount" required aria-label="Payment amount" />
        <input name="due" type="number" min={0} max={60} placeholder="due in days" required aria-label="Due in how many days" />
        <button className="cta" type="submit">Add plan</button>
      </form>
    </>
  );
}

export function WhyCard({ profile, m, go, showArt = false }: ScreenProps & { showArt?: boolean }) {
  const p = m.pick;
  const art = showArt ? p.card.source?.art : undefined;
  return (
    <>
      <h2 className="h">Why this card?</h2>
      {art && p.card.source && (
        <figure className="card-art">
          <img src={art} alt={`${p.card.name} card, image from ${p.card.source.issuer}`} width={300} height={189} />
          <figcaption>Image: {p.card.source.issuer}. Not affiliated with CardFit.</figcaption>
        </figure>
      )}
      <div className="k dark">
        <div className="lab">Estimated savings vs your card</div>
        <div className="big num">{usd(Math.max(0, m.saving))}/year</div>
        <div className="small">{art ? 'Averaged over 2 years' : `${p.card.name} · averaged over 2 years`}</div>
      </div>
      {p.card.source && (
        <div className="k">
          <div className="row"><b>{p.card.name}</b>{!art && <span className="pill">{p.card.source.issuer}</span>}</div>
          <div className="small">
            {p.card.source.confidence === 'issuer'
              ? `Our estimate uses terms we saw on ${p.card.source.issuer}'s site on ${new Date(`${p.card.source.checked}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. `
              : `We couldn't confirm these terms on ${p.card.source.issuer}'s own page. `}
            They're our assumptions, not confirmed by the issuer, and they change. Check the issuer before you apply. Approval is up to the issuer.
          </div>
        </div>
      )}
      <div className="k">
        <b>The math</b>
        <div className="row"><span>Your card today</span><span className="num">{usd(m.current.twoYearAvg)}/yr</span></div>
        <div className="row"><span>Rewards on {usd(m.total)} of spending</span><span className="num">+{usd(p.rewards)}</span></div>
        {p.bonus > 0 && <div className="row"><span>Sign-up bonus, year 1 only (÷2)</span><span className="num">+{usd(p.bonus / 2)}</span></div>}
        {p.fee > 0 && <div className="row"><span>Annual fee</span><span className="num">−{usd(p.fee)}</span></div>}
        {profile.carriedBalance > 0 && (
          <div className="row"><span>Interest on {usd(profile.carriedBalance)} balance</span><span className="num">−{usd((p.interestY1 + p.interestY2) / 2)}</span></div>
        )}
        {p.transferFee > 0 && (
          <div className="row"><span>{p.card.balanceTransfer?.introMonths}-month 0% transfer fee (÷2)</span><span className="num">−{usd(p.transferFee / 2)}</span></div>
        )}
        <div className="row"><b>CardFit pick</b><b className="num">{usd(p.twoYearAvg)}/yr</b></div>
      </div>
      <div className="k">
        <b>Show our homework</b>
        <div className="small">
          We ran 12 months of your spending through all {m.ranked.length} cards in our catalog. We ranked them on what you keep each year, so a one-time bonus can't win on its own. Compared with the best free 2% card, our pick earns you {usd(m.edgeOverGeneric)} more a year.
        </div>
      </div>
      {p.card.source ? (
        <a className="cta l link" href={p.card.source.url} target="_blank" rel="noreferrer">See terms on {p.card.source.issuer}'s site</a>
      ) : (
        <button className="cta l" type="button" onClick={() => go('join')}>Apply for this card</button>
      )}
      <p className="small">CardFit may earn a fee if you're approved. It doesn't change the ranking.</p>
    </>
  );
}

export function Spending({ profile, m, go }: ScreenProps) {
  const s = profile.monthlySpend;
  const max = Math.max(1, ...CATEGORIES.map((c) => s[c]));
  return (
    <>
      <h2 className="h">Your spending profile</h2>
      <div className="k dark">
        <div className="row"><span>Average month</span><b className="num">{usd(m.total / 12)}</b></div>
        <div className="row"><span>Year analysed</span><b className="num">{usd(m.total)}</b></div>
      </div>
      <div className="k">
        {CATEGORIES.filter((c) => s[c] > 0).sort((a, b) => s[b] - s[a]).map((c) => (
          <div key={c} style={{ padding: '6px 0' }}>
            <div className="row" style={{ padding: 0 }}><span>{CATEGORY_LABEL[c]}</span><span className="num">{usd(s[c])}/mo</span></div>
            <div className="bar"><b style={{ width: `${(100 * s[c]) / max}%` }} /></div>
          </div>
        ))}
      </div>
      <button className="cta" type="button" onClick={() => go('card')}>Back to my match</button>
    </>
  );
}

const EMAIL_KEY = 'cardfit-email';

export function Join() {
  const [email, setEmail] = useState<string | null>(() => {
    try { return localStorage.getItem(EMAIL_KEY); } catch { return null; }
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get('email')).trim();
    setEmail(v);
    try { localStorage.setItem(EMAIL_KEY, v); } catch { /* storage unavailable */ }
  };
  if (email)
    return (
      <>
        <h2 className="h">You're on the list.</h2>
        <div className="k lime"><b>{email}</b><div className="small">We'll email you when bank linking opens in NYC.</div></div>
        <button className="cta" type="button" onClick={() => { setEmail(null); try { localStorage.removeItem(EMAIL_KEY); } catch { /* noop */ } }}>Use a different email</button>
      </>
    );
  return (
    <>
      <h2 className="h">Let's get you approved.</h2>
      <div className="k"><div className="small">Early access opens to NYC students and first-jobbers first. Link Klarna, Affirm and Afterpay securely when it launches.</div></div>
      <form className="join k" onSubmit={submit}>
        <label className="lab" htmlFor="em">Email address</label>
        <input id="em" name="email" type="email" required placeholder="you@school.edu" autoComplete="email" />
        <button className="cta l" type="submit">Claim early access</button>
      </form>
      <p className="small">Demo: the email is saved only in this browser. Swap in a backend (see README) to collect sign-ups.</p>
    </>
  );
}
