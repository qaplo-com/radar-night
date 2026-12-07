# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qaplo-com/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qaplo-com/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar — a dashboard that finds the protocols whose token does not
exist yet, ranks them by implied value, and shows how to farm each one.
Built for make.fun's "Build the best token launch radar" bounty
($1,325 in USDC, 10 paid places).

> **Submitting:** this entry goes to a NEW public repository under
> `qaplo-com` (same account as the 6 Dec entry in `radar2026`, which it
> replaces), created after the competition opens (2026-11-14T10:00:00Z).
> Set the repository's GitHub About (website: the bounty page, topic:
> `makefun`). Ownership is proven by `.makefun/owner.json` naming the
> account's wallet.

## The board

- **198 rows**: all 40 watchlist protocols (TVL ≥ $50M, no token on
  record) plus all 158 other rankable pre-token protocols — the whole
  rankable universe, not a sample.
- **Model radar-2** (`docs/METHOD.md`): implied value from the snapshot's
  own figures only — TVL × 0.25, seven-day growth clamped to −80…+150%,
  maturity that rises to 1.0 at three years with no token and eases back
  to 0.85 by seven, and chain breadth up to +15%. No name is special-cased.
- **Farm plans**: six steps per protocol, specific to its category
  (supply, liquidity, stake, margin, mint, …), each with a cost and a
  time, plus the category's named risk.
- **Live token view**: the 24 largest protocols that already trade, shown
  with their market caps, set aside from the ranking.

## Run it

```sh
# the sealed snapshot lives at /input/snapshot.json in the grader;
# locally, point --input at the kit's copy
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
# then serve out/ and open dashboard/index.html
node serve.ts --port 8080
# open http://localhost:8080/dashboard/
```

Or hand it in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — the hand-in program: reads the snapshot, writes
  `board.json` and `data.js`, copies `dashboard/` and `screenshots/`,
  writes `dossier.json` with the kit's `buildDossier`.
- `lib/model.ts` — model radar-2: scoring, ranking, farm plans, live set.
- `dashboard/` — the static page: `index.html`, `app.css` ("Radar Night"
  dark theme), `app.js`. No network, no framework.
- `screenshots/` — 3 real renders of the dashboard: the board, a detail
  view, a filtered view.
- `docs/METHOD.md` — the model, the farm plans, and the stated limit
  (the snapshot carries no parent-protocol field).
- `docs/DESIGN.md` — the design thinking behind the page.
- `vendor/makefun-board.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local viewing.

## Bounty

- Bounty: https://make.fun/bounty/token-radar-01
- Entries close: 2026-12-14T10:00:00Z (17:00 WIB, 14 Dec 2026)

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
