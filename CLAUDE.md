# CardFit — notes for Claude Code

Vite + React 18 + TypeScript. Team 508 class project (Cornell TECH 5900): a BNPL tracker plus a credit-card matching engine.

## Commands
- `npm run dev`: dev server
- `npm test`: Vitest. **Run it after any change in `src/engine/`.**
- `npm run build`: `tsc -b` + Vite build. Must pass before you're done.

## Rules
- `src/engine/` is pure TypeScript: no React, no DOM except `csv.ts` (which takes a string). Keep it that way.
- Engine results must keep matching `CardFit_Experiment2_Dataset.xlsx`. The parity tests in `engine.test.ts` (P01, P11) are the contract. Don't change expected values to make a test pass.
- All on-screen numbers derive from the single `Profile` state in `App.tsx`. Don't add parallel state for derived values.
- Design tokens are in `styles.css` (navy `#0f1420`, lime `#d9f26b`, coral `#f0735a`, Plus Jakarta Sans). Match the team's Figma "Studio Experiment".
- Card terms are assumptions. Never present them as verified issuer terms in UI copy.
- Money copy is plain English, sentence case, no promises of approval (FTC / TILA ad rules: see the team's Feature × Legal map).
