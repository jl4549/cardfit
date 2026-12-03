import { useMemo, useState, type ChangeEvent } from 'react';
import { PROFILES } from './data/profiles';
import { match } from './engine/engine';
import { track } from './engine/tracker';
import { parseStatement } from './engine/csv';
import type { BnplPlan, Profile } from './engine/types';
import { Home, Join, Plans, Spending, WhyCard, type Tab } from './components/screens';
import { EngineTable } from './components/EngineTable';

const TABS: [Tab, string][] = [
  ['home', 'Home'],
  ['plans', 'Plans'],
  ['card', 'Why this card'],
  ['spend', 'Spending'],
  ['join', 'Join'],
];

const clone = (p: Profile): Profile => structuredClone(p);

export default function App() {
  const [profile, setProfile] = useState<Profile>(() => clone(PROFILES[0]));
  const [tab, setTab] = useState<Tab>('home');
  const [msg, setMsg] = useState('');

  // Every number on screen is derived from the profile — edit a plan and both engines rerun.
  const m = useMemo(() => match(profile.monthlySpend, profile.carriedBalance, profile.currentCardId), [profile]);
  const t = useMemo(() => track(profile), [profile]);

  const setPlans = (plans: BnplPlan[]) => setProfile((p) => ({ ...p, plans }));

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseStatement(await file.text());
      setProfile(parsed.profile);
      setTab('home');
      setMsg(`Read ${parsed.transactions} transactions over ${parsed.months} month${parsed.months > 1 ? 's' : ''} and found ${parsed.profile.plans.length} BNPL plan${parsed.profile.plans.length === 1 ? '' : 's'}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not read that file.');
    }
    e.target.value = '';
  };

  const props = { profile, m, t, go: setTab };

  return (
    <>
      <header className="top">
        <h1>CardFit: one number for every BNPL plan, and the card that saves you money</h1>
        <p>Pick a user or upload a bank statement (CSV). Every number on the phone is calculated live by the tracker and the matching engine.</p>
        <div className="ctl">
          <div className="seg" role="group" aria-label="Demo user">
            {PROFILES.map((p) => (
              <button key={p.key} type="button" aria-pressed={profile.key === p.key}
                onClick={() => { setProfile(clone(p)); setTab('home'); setMsg(''); }}>
                {p.name} · {p.tag}
              </button>
            ))}
            {profile.key === 'upload' && <button type="button" aria-pressed="true">Your upload</button>}
          </div>
          <label className="up">
            Upload statement CSV
            <input type="file" accept=".csv,text/csv" onChange={onUpload} />
          </label>
          <a className="toggle" href="/sample-statement.csv" download>Download sample CSV</a>
          <div className="msg" role="status">{msg}</div>
        </div>
      </header>

      <main className="stage">
        <section aria-label="CardFit app">
          <div className="phone">
            <div className="screen">
              <div className="sb"><span>9:41</span><span>{profile.name}</span></div>
              <div className="view">
                {tab === 'home' && <Home {...props} />}
                {tab === 'plans' && <Plans {...props} setPlans={setPlans} />}
                {tab === 'card' && <WhyCard {...props} />}
                {tab === 'spend' && <Spending {...props} />}
                {tab === 'join' && <Join />}
              </div>
              <nav className="tabs" role="tablist">
                {TABS.map(([k, label]) => (
                  <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}>
                    <i />{label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </section>
        <EngineTable profile={profile} m={m} totalOwed={t.totalOwed} />
      </main>
    </>
  );
}
