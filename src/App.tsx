import { useMemo, useState, type ChangeEvent } from 'react';
import { PROFILES } from './data/profiles';
import { match } from './engine/engine';
import { REAL_CATALOG, REAL_GENERIC_ID } from './engine/realCatalog';
import { track } from './engine/tracker';
import { parseStatement } from './engine/csv';
import type { BnplPlan, Profile } from './engine/types';
import { Home, Join, Plans, Spending, WhyCard, type Tab } from './components/screens';
import { EngineTable, type CatalogMode } from './components/EngineTable';
import { LinkAccounts, Welcome } from './components/onboarding';
import { PaydaySetup, V2Screens, loadPrefs, savePrefs, type ReminderPrefs, type V2Tab } from './components/v2';
import { logEvent } from './analytics';
import { addDays } from './engine/tracker';
import { PersonaPanel } from './components/persona';

const TABS: [Tab, string][] = [
  ['home', 'Home'],
  ['plans', 'Plans'],
  ['card', 'Why this card'],
  ['spend', 'Spending'],
  ['join', 'Join'],
];

/** Where the phone is: the two onboarding screens from the Figma prototype, then the tabbed app. */
type Stage = 'welcome' | 'link' | 'app';
/** v2 adds a payday step before the app (PRD: Safe to spend in under 60 seconds). */
type V2Stage = 'welcome' | 'link' | 'payday' | 'app';
/** Page view: the clickable prototype, or the engine's full ranking ("show our homework"). */
type View = 'prototype' | 'v2' | 'engine';

const VIEW_LABEL: Record<View, string> = { prototype: 'Prototype v1', v2: 'v2 · tracker first', engine: 'Engine' };

const clone = (p: Profile): Profile => structuredClone(p);

export default function App() {
  const [profile, setProfile] = useState<Profile>(() => clone(PROFILES[0]));
  const [tab, setTab] = useState<Tab>('home');
  const [stage, setStage] = useState<Stage>('welcome');
  const [view, setView] = useState<View>('prototype');
  const [catalogMode, setCatalogMode] = useState<CatalogMode>('real');
  const [msg, setMsg] = useState('');
  const [v2Stage, setV2Stage] = useState<V2Stage>('welcome');
  const [v2Tab, setV2Tab] = useState<V2Tab>('home');
  const [simDay, setSimDay] = useState(0);
  const [prefs, setPrefsState] = useState<ReminderPrefs>(loadPrefs);
  const setPrefs = (p: ReminderPrefs) => { setPrefsState(p); savePrefs(p); };

  // Every number on screen is derived from the profile — edit a plan and both engines rerun.
  const m = useMemo(
    () => match(profile.monthlySpend, profile.carriedBalance, profile.currentCardId, 'twoYearAvg',
      catalogMode === 'real' ? { catalog: REAL_CATALOG, genericId: REAL_GENERIC_ID } : {}),
    [profile, catalogMode],
  );
  const t = useMemo(() => track(profile), [profile]);

  const setPlans = (plans: BnplPlan[]) => setProfile((p) => ({ ...p, plans }));

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseStatement(await file.text());
      setProfile(parsed.profile);
      setTab('home');
      setStage('app');
      setV2Stage((st) => (st === 'app' ? 'app' : 'payday'));
      setMsg(`Read ${parsed.transactions} transactions over ${parsed.months} month${parsed.months > 1 ? 's' : ''} and found ${parsed.profile.plans.length} BNPL plan${parsed.profile.plans.length === 1 ? '' : 's'}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not read that file.');
    }
    e.target.value = '';
  };

  // Simulated linking: keep only the plans from the providers the user ticked.
  const onLink = (providers: string[]) => {
    setProfile((p) => ({ ...p, plans: p.plans.filter((plan) => providers.includes(plan.provider)) }));
    setTab('home');
    setStage('app');
  };
  const onV2Link = (providers: string[]) => {
    setProfile((p) => ({ ...p, plans: p.plans.filter((plan) => providers.includes(plan.provider)) }));
    setV2Stage('payday');
  };

  // Replaying restores the demo user's full plan list, so unticked providers can be re-linked.
  const replay = () => {
    const base = PROFILES.find((p) => p.key === profile.key);
    if (base) setProfile(clone(base));
    setStage('welcome');
    setV2Stage('welcome');
    setV2Tab('home');
    setSimDay(0);
    setMsg('');
  };

  const props = { profile, m, t, go: setTab };

  return (
    <>
      <header className="top">
        <h1>CardFit: one number for every BNPL plan, and the card that saves you money</h1>
        <p>Pick a user or upload a bank statement (CSV). Every number on the phone is calculated live by the tracker and the matching engine.</p>
        <div className="views" role="tablist" aria-label="Page view">
          {(['prototype', 'v2', 'engine'] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}>
              {VIEW_LABEL[v]}
            </button>
          ))}
        </div>
        <div className="ctl">
          <div className="seg" role="group" aria-label="Demo user">
            {PROFILES.map((p) => (
              <button key={p.key} type="button" aria-pressed={profile.key === p.key}
                onClick={() => { setProfile(clone(p)); setTab('home'); setV2Tab('home'); setSimDay(0); setMsg(''); }}>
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
          {(view === 'v2' ? v2Stage !== 'welcome' : stage === 'app') && <button className="toggle replay" type="button" onClick={replay}>Replay onboarding</button>}
          <div className="msg" role="status">{msg}</div>
        </div>
      </header>

      <main className={`stage ${view}`}>
        {view === 'prototype' && (
          <section aria-label="CardFit app">
            <div className="phone">
              <div className={`screen${stage === 'welcome' ? ' dark' : ''}`}>
                <div className="sb"><span>9:41</span><span>{profile.name}</span></div>
                {stage === 'welcome' && <Welcome onStart={() => setStage('link')} />}
                {stage === 'link' && (
                  // key: switching demo user re-seeds which providers are pre-checked
                  <LinkAccounts key={profile.key} profile={profile} onBack={() => setStage('welcome')} onLink={onLink} onUpload={onUpload} />
                )}
                {stage === 'app' && (
                  <>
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
                  </>
                )}
              </div>
            </div>
          </section>
        )}
        {view === 'v2' && (
          <>
          <PersonaPanel profile={profile} />
          <section aria-label="CardFit v2 app">
            <div className="phone">
              <div className={`screen push-host${v2Stage === 'welcome' ? ' dark' : ''}`}>
                <div className="sb">
                  <span>{simDay === 0 ? '9:41' : addDays(new Date(), simDay).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                  <span>{profile.name}</span>
                </div>
                {v2Stage === 'welcome' && <Welcome onStart={() => { logEvent('onboarding_started'); setV2Stage('link'); }} />}
                {v2Stage === 'link' && (
                  <LinkAccounts key={profile.key} profile={profile} onBack={() => setV2Stage('welcome')} onLink={onV2Link} onUpload={onUpload} />
                )}
                {v2Stage === 'payday' && (
                  <PaydaySetup key={profile.key} profile={profile} onBack={() => setV2Stage('link')}
                    onDone={(patch) => { setProfile((p) => ({ ...p, ...patch })); logEvent('setup_done', { plans: profile.plans.length }); setV2Tab('home'); setV2Stage('app'); }} />
                )}
                {v2Stage === 'app' && (
                  <V2Screens profile={profile} m={m} t={t} tab={v2Tab} go={setV2Tab} setProfile={setProfile} prefs={prefs} setPrefs={setPrefs} day={simDay} setDay={setSimDay} />
                )}
              </div>
            </div>
          </section>
          </>
        )}
        {view === 'engine' && <EngineTable profile={profile} m={m} totalOwed={t.totalOwed} mode={catalogMode} setMode={setCatalogMode} />}
      </main>
    </>
  );
}
