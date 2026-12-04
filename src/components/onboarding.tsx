import { useState, type ChangeEvent } from 'react';
import type { Profile } from '../engine/types';

/** Providers offered on the Figma "Connect accounts" screen, in the same order. */
export const LINKABLE_PROVIDERS: { name: string; blurb: string }[] = [
  { name: 'Klarna', blurb: 'Pay in 4 and financing' },
  { name: 'Affirm', blurb: 'Monthly payment plans' },
  { name: 'Afterpay', blurb: 'Pay in 4 installments' },
  { name: 'Zip', blurb: 'Pay in 4 installments' },
];

/** Onboarding step 1 (Figma "Onboard"): the one-number promise. */
export function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <div className="ob ob-welcome">
      <div className="ob-top">
        <span className="ob-brand">CardFit</span>
        <span className="ob-chip">Early access</span>
      </div>
      <h2 className="ob-h">One number, not five apps.</h2>
      <p className="ob-sub">See every BNPL plan and credit card in one total.</p>
      <ConvergeArt />
      <p className="ob-cap">All your plans. One clear picture.</p>
      <button className="ob-cta" type="button" onClick={onStart}>
        Get started <Arrow />
      </button>
      <p className="ob-foot">Less app-hopping. More peace of mind.</p>
    </div>
  );
}

interface LinkProps {
  profile: Profile;
  onBack: () => void;
  onLink: (providers: string[]) => void;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
}

/** Onboarding step 2 (Figma "Link accounts"): pick BNPL providers to (simulate) linking. */
export function LinkAccounts({ profile, onBack, onLink, onUpload }: LinkProps) {
  // Pre-check the providers this user actually has plans with.
  const [picked, setPicked] = useState<Set<string>>(() => new Set(profile.plans.map((p) => p.provider)));
  const toggle = (name: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <div className="ob ob-link">
      <div className="ob-nav">
        <button className="ob-back" type="button" onClick={onBack} aria-label="Back">
          <Arrow left />
        </button>
        <span className="ob-eyebrow">Connect accounts</span>
        <span aria-hidden="true" />
      </div>
      <div className="ob-lock" aria-hidden="true"><Lock /></div>
      <h2 className="ob-h center">Link your accounts securely.</h2>
      <p className="ob-sub center">Select your BNPL providers.</p>

      <fieldset className="ob-list">
        <legend className="sr">BNPL providers</legend>
        {LINKABLE_PROVIDERS.map(({ name, blurb }) => (
          <label className="ob-opt" key={name}>
            <span>
              <b>{name}</b>
              <span className="small">{blurb}</span>
            </span>
            <input type="checkbox" checked={picked.has(name)} onChange={() => toggle(name)} />
            <span className="ob-box" aria-hidden="true" />
          </label>
        ))}
      </fieldset>

      <div className="ob-note">
        <Info />
        <span>Simulation only. No accounts are linked and no login details are requested.</span>
      </div>

      <button className="ob-cta" type="button" disabled={picked.size === 0} onClick={() => onLink([...picked])}>
        Link selected accounts
      </button>
      <label className="ob-alt">
        Or upload a bank statement (CSV)
        <input type="file" accept=".csv,text/csv" onChange={onUpload} />
      </label>
    </div>
  );
}

/* ---------- Icons and art (inline SVG, inherit currentColor) ---------- */

function Arrow({ left = false }: { left?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={left ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Lock() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2" />
    </svg>
  );
}

function Info() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

/** Five plans (lines) converging into one number. */
function ConvergeArt() {
  const ys = [20, 75, 130, 185, 240];
  const colors = ['var(--lime)', 'var(--coral)', '#ffffff', 'var(--lime)', '#a9b0bd'];
  const meet = { x: 225, y: 130 };
  return (
    <svg className="ob-art" viewBox="0 0 340 260" role="img" aria-label="Five payment plans merging into one number">
      {ys.map((y, i) => (
        <g key={y}>
          <path d={`M24 ${y} H110 C170 ${y} 170 ${meet.y} ${meet.x} ${meet.y}`} fill="none" stroke={colors[i]} strokeWidth="1.75" />
          <circle cx="14" cy={y} r="10" fill="var(--navy)" stroke={colors[i]} strokeWidth="1.75" />
        </g>
      ))}
      <path d={`M${meet.x} ${meet.y} H250`} stroke="#ffffff" strokeWidth="1.75" />
      <circle cx="285" cy={meet.y} r="54" fill="none" stroke="#ffffff22" strokeWidth="1.5" />
      <circle cx="285" cy={meet.y} r="42" fill="var(--lime)" />
      <text x="285" y={meet.y + 15} textAnchor="middle" fontSize="44" fontWeight="800" fill="var(--navy)">1</text>
    </svg>
  );
}
