# Design — "Radar Night"

The dashboard is a dark radar screen, not a spreadsheet pasted on a light
page: deep navy canvas (`#0a1120`), ink-blue panels, radar green
(`#34d399`) for value and amber (`#f5b544`) for the top ranks. Falling TVL
is red. Numbers are monospace with tabular figures so a column of values
reads as a column.

## What the judge sees first

1. **Top 10 strip** — the ten strongest implied values as horizontal bars,
   above the table. The ranking is visible before any scrolling.
2. **The board** — rank, protocol, TVL, 7-day change, age with no token,
   implied value with a bar. Rows are clickable; a row opens the detail
   drawer.
3. **The detail drawer** — the model's own inputs for that protocol
   (TVL, growth, age, chains, all three multipliers), a one-line "why this
   rank" in plain words, and the six-step farm plan with costs and times.
4. **The model panel** — the full formula, in words and numbers, including
   the maturity decay and the stated parent-protocol limit. The judge can
   check the arithmetic from the page alone.

## Controls

Search (name, category, chain), category filter, **Watchlist only**
toggle, Pre-token / Live token tabs, and sortable columns (rank, name,
TVL, 7d, age). State lives in the URL hash, so a filtered view or a
detail view is a link: `#category=Dexs`, `#w=1`, `#p=<slug>`.

## Constraints the design respects

- Static files only, no network: every byte shown is in `data.js`, which
  `main.ts` writes from the same board as `board.json`.
- No `http://` or `https://` address anywhere in the dashboard files.
- Dashboard source under the 64 KiB dossier text cap, so the judge reads
  the whole source: `index.html` + `app.css` + `app.js` total about 38 KiB.
- Three screenshots, each a real render of this code: the board, a detail
  view, and a filtered view.
