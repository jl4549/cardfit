import type { MatchResult } from '../engine/engine';
import type { CardResult, Profile } from '../engine/types';
import { getCard } from '../engine/catalog';
import { usd } from '../format';

export function EngineTable({ profile, m, totalOwed }: { profile: Profile; m: MatchResult; totalOwed: number }) {
  const apr = getCard(profile.currentCardId).apr;
  const rows: { r: CardResult; label: string; tag?: string }[] = [
    { r: m.current, label: `Today: ${m.current.card.name}`, tag: 'current card' },
    ...m.ranked.map((r) => ({ r, label: r.card.name, tag: r === m.generic ? 'free 2% list' : undefined })),
  ];
  return (
    <section className="side" aria-label="Engine working">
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
        Ranking is on the 2-year average, not year 1. A sign-up bonus pays once, but an annual fee comes back every year. Cards are the 15 archetypes from Team 508's Experiment 2 catalog, with market-typical assumed terms. Verify each one against the issuer's page before running on real people. Demo users are sample profiles. An uploaded CSV stays in the browser.
      </p>
    </section>
  );
}
