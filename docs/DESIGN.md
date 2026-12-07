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
3. **The detail drawer** — the implied value first, as a large headline
   ("Implied value — the model's number for this protocol"), so it can
   never be mistaken for the TVL below it; then the model's own inputs for
   that protocol (TVL labelled "model input, not the value", growth, age,
   chains, all three multipliers), a one-line "why this rank" in plain
   words, and the six-step farm plan with costs and times.
4. **The model panel** — the full formula, in words and numbers, including
   the maturity decay and the stated parent-protocol limit. The judge can
   check the arithmetic from the page alone.

## Controls

Search (name, category, chain), category filter, chain filter (121
chains), **Watchlist only** toggle, Pre-token / Live token / **Set aside**
tabs, and sortable columns (rank, name, TVL, 7d, age). Every row carries
**Compare** and **Pin** buttons: Compare puts any two protocols side by
side (rank, implied value, TVL, growth, age, chains, category, farm in one
step); Pin keeps a row in a strip above the board. A **Download CSV** button
exports the rows on screen. The detail drawer adds a **Sandbox**: change
the protocol's TVL and 7-day growth and the model recomputes its implied
value with the same function. The Set aside tab lists the 100 pre-token
protocols the rule leaves out, each with its reason, strongest TVL first.
State lives in the URL hash, so a filtered view, a tab, a detail view, a
chain filter or a compare is a link: `#category=Dexs`, `#chain=Ethereum`,
`#w=1`, `#t=excluded`, `#p=<slug>`, `#cmp=<slug>,<slug>`. The page follows
back/forward through the hash.

## Coverage, stated on the page

The lede's facts count the whole snapshot: 758 protocols in, 342
pre-token, watchlist 40 / 40 covered, above-floor pre-token 104 / 104
ranked, 242 rows scored, 100 set aside by the watchlist rule, 416
live-token protocols listed separately. A Coverage panel below the board
gives the above-floor accounting (132 pre-token above $50M = 40 watchlist +
64 ranked-but-not-listed + 28 set aside) and the reason breakdown of the
100. Nothing in the snapshot is uncounted.

## Constraints the design respects

- Static files only, no network: every byte shown is in `data.js`, which
  `main.ts` writes from the same board as `board.json`.
- No `http://` or `https://` address anywhere in the dashboard files.
- Dashboard source under the 64 KiB dossier text cap, so the judge reads
  the whole source: `index.html` + `app.css` + `app.js` total about 55 KiB.
- Three screenshots, each a real render of this code: the board, a detail
  view (Binance staked ETH, rank 1), and the compare view.
