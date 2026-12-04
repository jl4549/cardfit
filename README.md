# CardFit — working MVP (Team 508 · TECH 5900)

One number for every BNPL plan, and the credit card that actually saves you money.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # engine tests — checked against the Experiment 2 spreadsheet
npm run build    # production build in dist/
```

## What works

| Screen | What is computed live |
|---|---|
| Home | Safe to spend = checking − BNPL payments due before payday. "Warned, not fined" shortfall alert at the user's usual spending pace. |
| Plans | Add / edit / remove Klarna, Affirm, Afterpay, Zip plans. Everything reruns on each change. |
| Why this card | Runs 12 months of spending through 15 cards, shows the math line by line. |
| Spending | Category breakdown from the profile or the uploaded CSV. |
| Join | Early-access email capture (stored in the browser for now). |
| Right panel | The engine's full ranking table: rewards, bonus, fee, interest, year 1, year 2, 2-year average. |

Upload any bank CSV with `date, description, amount` columns. Merchants are categorized by keyword, and Klarna/Affirm/Afterpay/Zip lines become BNPL plans. A sample is in `public/sample-statement.csv`.

## Architecture

```
src/
├── engine/            ← pure TypeScript, no React. The product's brain.
│   ├── types.ts         Card, Profile, BnplPlan, CardResult
│   ├── catalog.ts       15-card catalog from CardFit_Experiment2_Dataset.xlsx
│   ├── engine.ts        match(): evaluate every card, rank, compare to status quo + generic 2%
│   ├── tracker.ts       track(): safe-to-spend, total owed, shortfall warning
│   ├── csv.ts           parseStatement(): bank CSV → Profile (Papa Parse)
│   └── engine.test.ts   Vitest: parity with the team spreadsheet (P01, P11)
├── data/profiles.ts   Sample demo users (Jimmy, Sofia)
├── components/
│   ├── screens.tsx      Phone screens: Home, Plans, WhyCard, Spending, Join
│   └── EngineTable.tsx  "Show our homework" ranking table
├── App.tsx            State: one Profile → useMemo(match, track) → screens
└── styles.css         Figma tokens: navy #0f1420, lime #d9f26b, coral #f0735a
```

**Why it's split this way.** Professional fintech teams keep the money logic in a pure module with no UI imports, so the same function can run in the browser, on a server, and in tests. Here `engine/` does not know React exists. The UI only does `profile → match() / track() → render`. One state object goes in, and every number is derived from it, so the app never shows two numbers that disagree.

**Engine rules** (identical to the spreadsheet's Backtest tab):
- Rewards = Σ yearly category spend × rate, capped at the card's max annual reward.
- Sign-up bonus counts in year 1 only, and only if a quarter of yearly spend clears the minimum.
- Interest = carried balance × APR for the months a 0% intro doesn't cover, plus the transfer fee once. Year 2 pays full interest.
- **Ranking:** the 2-year average by default (a bonus pays once, a fee every year). `match(..., 'year1')` reproduces the M5 spreadsheet's year-1 ranking.

## Honest limits (say these if asked on Demo Day)

- Card terms are **assumed market-typical archetypes**, not verified issuer quotes.
- Bank linking is CSV upload, not Plaid yet (de-risking row 1 / row 17 are next).
- The BNPL due dates found in a CSV are estimated. Real dates need provider data.
- Sign-ups are stored in the browser, not a database.

## Next steps

1. **Plaid sandbox** for bank linking → replaces CSV upload (`src/engine/csv.ts` keeps the same `Profile` output).
2. **Sign-up backend**: a tiny Node/Express or Supabase endpoint for the Join form.
3. **Verify catalog**: fill in real cards plus source URLs, then flip `Verified = Y`.
4. **Deploy**: `npm run build` → drag `dist/` to Netlify or Vercel for a public demo link.

Not legal or financial advice.
