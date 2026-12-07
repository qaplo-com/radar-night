# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qaplo-com/radar-night/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qaplo-com/radar-night/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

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
- **Model radar-3** (`docs/METHOD.md`): implied value is an expected
  value — a Huber size curve fitted to the snapshot's 128 live-token
  protocols (log market cap on log TVL, R² 0.19, held-out miss 3.38x /
  3.14x vs the starter's 6.37x / 5.26x) times a calibrated launch-odds
  prior (falls with age, rises with growth, mean 0.55). No name is
  special-cased. Rank ranges come from 200 bootstrap refits.
- **Farm plans and verdicts**: six steps per protocol, specific to its
  category (supply, liquidity, stake, margin, mint, …), each with a cost
  and a time, plus the category's named risk — and a verdict (FARM /
  WAIT / SKIP) from net economics: 43 FARM, 120 WAIT, 35 SKIP.
- **Quarantine**: the six giants (Bybit, Bitfinex, Robinhood, WBTC,
  Binance staked ETH, Coinbase Bridge) are named and priced, never
  ranked — they are exchanges, bridges and staked forms of tokens that
  already trade.
- **Live token view**: all 416 protocols that already trade, shown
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
- `lib/model.ts` — model radar-3: fitted size curve, launch-odds prior,
  ranking, bootstrap rank ranges, farm plans and verdicts, live set,
  quarantine, held-out validation.
- `dashboard/` — the static page: `index.html`, `app.css` ("Radar Night"
  dark theme), `app.js`. No network, no framework.
- `screenshots/` — 3 real renders of the dashboard: the board, a detail
  view with the size-curve scatter, and the compare view.
- `docs/METHOD.md` — the model, the farm plans, and the stated limit
  (the snapshot carries no parent-protocol field).
- `docs/DESIGN.md` — the design thinking behind the page.
- `vendor/makefun-board.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local viewing.

## Bounty

- Bounty: https://make.fun/bounty/token-radar-01
- Entries close: 2026-12-14T10:00:00Z (17:00 WIB, 14 Dec 2026)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
