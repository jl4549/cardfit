import type { MatchResult } from '../engine/engine';
import type { CardResult, Profile } from '../engine/types';
import { getCard } from '../engine/catalog';
import { EXCLUDED_REAL_CARDS } from '../engine/realCatalog';
import { usd } from '../format';

/** Which cards the engine ranks: real cards (sourced issuer terms) or the Experiment 2 archetypes. */
export type CatalogMode = 'real' | 'archetype';

interface Props {
  profile: Profile;
  m: MatchResult;
  totalOwed: number;
  mode: CatalogMode;
  setMode: (m: CatalogMode) => void;
}

const checkedOn = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function EngineTable({ profile, m, totalOwed, mode, setMode }: Props) {
  const apr = getCard(profile.currentCardId).apr;
  const rows: { r: CardResult; label: string; tag?: string }[] = [
    { r: m.current, label: `Today: ${m.current.card.name}`, tag: 'current card' },
    ...m.ranked.map((r) => ({ r, label: r.card.name, tag: r === m.generic ? 'free 2% list' : undefined })),
  ];
  return (
    <section className="side" aria-label="Engine working">
      <div className="seg cat" role="group" aria-label="Card catalog">
        <button type="button" aria-pressed={mode === 'real'} onClick={() => setMode('real')}>Real cards</button>
        <button type="button" aria-pressed={mode === 'archetype'} onClick={() => setMode('archetype')}>Experiment 2 archetypes</button>
      </div>
      <h2>How the engine ranked every card</h2>
      <p className="sub">
        {profile.name}: {usd(m.total)} spent a year
        {profile.carriedBalance ? `, ${usd(profile.carriedBalance)} balance at ${(apr * 100).toFixed(2)}% APR` : ', pays in full'}.{' '}
        {m.ranked.length} cards tested against their current card and a free 2% card.
      </p>
      <div className="kpis">
        <div className="kpi"><b className="num">{usd(Math.max(0, m.saving))}/yr</b><span>saved vs current card</span></div>
        <div className="kpi"><b className="num">{usd(m.edgeOverGeneric)}/yr</b><span>more than a free 2% card</span></div>
        <div className="kpi"><b className="num">{usd(totalOwed)}</b><span>BNPL owed, all providers</span></div>
      </div>
      <div className="ledger">
        <table>
          <thead>
            <tr><th>Card</th><th>Rewards</th><th>Bonus</th><th>Fee</th><th>Interest + transfer</th><th>Year 1</th><th>Year 2</th><th>2-yr avg</th></tr>
          </thead>
          <tbody>
            {rows.map(({ r, label, tag }, i) => (
              <tr key={i} className={r === m.pick ? 'win' : undefined}>
                <td>
                  {label}
                  {r.card.balanceTransfer && <span className="tag">{r.card.balanceTransfer.introMonths} mo 0%</span>}
                  {tag && <span className="tag">{tag}</span>}
                  {r.card.source && (
                    <div className="src">
                      <a href={r.card.source.url} target="_blank" rel="noreferrer">{r.card.source.issuer}</a>
                      {' · '}
                      {r.card.source.confidence === 'issuer' ? `checked ${checkedOn(r.card.source.checked)}` : 'not confirmed on issuer page'}
                      {r.card.source.note && <span className="src-note"> · {r.card.source.note}</span>}
                    </div>
                  )}
                </td>
                <td className="num">{usd(r.rewards)}</td>
                <td className="num">{r.bonus ? usd(r.bonus) : '–'}</td>
                <td className="num">{r.fee ? usd(r.fee) : '–'}</td>
                <td className="num">{r.interestY1 + r.transferFee ? '−' + usd(r.interestY1 + r.transferFee) : '–'}</td>
                <td className="num">{usd(r.year1)}</td>
                <td className="num">{usd(r.year2)}</td>
                <td className="num"><b>{usd(r.twoYearAvg)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Ranking is on the 2-year average, not year 1. A sign-up bonus pays once, but an annual fee comes back every year.{' '}
        {mode === 'real' ? (
          <>
            Real cards: terms read from each issuer's page; purchase APR is the top of the issuer's range. Anything we couldn't confirm is counted conservatively (no bonus, no transfer offer).
            Left out: {EXCLUDED_REAL_CARDS.map((c) => `${c.name} (${c.reason})`).join('; ')}. Terms change: check the issuer before applying. Approval is up to the issuer.
            The current card stays the user's existing card.
          </>
        ) : (
          <>Cards are the 15 archetypes from Team 508's Experiment 2 catalog, with market-typical assumed terms. Verify each one against the issuer's page before running on real people.</>
        )}{' '}
        Demo users are sample profiles. An uploaded CSV stays in the browser.
      </p>
    </section>
  );
}
