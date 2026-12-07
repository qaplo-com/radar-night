# Method — Token Radar, model radar-2

Snapshot: DefiLlama protocol index, fetched 2026-11-14, 758 protocols at or
above $5M TVL. Watchlist floor: $50M TVL. Watchlist: 40 protocols.

## Who is ranked

A protocol is **pre-token** when its record carries no token: `mcap_usd`,
`gecko_id` and `symbol` are all null. The board ranks every protocol that
passes the watchlist rule's observable parts:

- TVL at or above the floor (watchlist, 40 rows), or below it (early radar);
- pre-token;
- category not Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking,
  Restaked BTC or CEX;
- name does not end in a version marker (`V2`, `v2`, `2.0`, …);
- name carries no whole word `wrapped`, `staked` or `staking`;
- name does not begin with an exchange name (Binance, Coinbase, …).

That gives **198 rows: 40 watchlist + 158 early**. The board is the whole
rankable universe, not a TVL-capped sample — unlike a board that stops at an
arbitrary 160 early rows. Of the 158 early rows, 138 sit below the floor
and 20 sit above it without being on the watchlist (the house rule leaves
those 20 out on its parent-protocol part, which the snapshot does not
carry, so the board ranks them and says so). Live-token protocols are set
aside in a separate Live token view with their market caps, never mixed into
the ranking. (Of the snapshot's 342 pre-token protocols, 144 are left out by
the rule above — wrapped, staked, bridged, exchange or versioned products —
and 198 are ranked.)

**Stated limit.** The snapshot carries no `parentProtocol` field, so that
part of the house's watchlist rule cannot be applied to the early rows. A
few early rows may in fact be a product of another protocol (for example a
curator vault of a larger manager). The dashboard says this on the model
panel; nothing in the board claims otherwise.

## Implied value (radar-2)

```
base       = tvl_usd x 0.25
growth     = clamp(change_7d, -80, 150) per cent
growthMult = 1 + (growth / 100) x 0.6
maturity   = 0.6 + min(age, 1095) / 1095 x 0.4        age <= 3 years
           = 1.0 - 0.15 x min(age - 1095, 1460) / 1460   after that, to 0.85
breadth    = 1 + 0.03 x min(chains - 1, 5)            1.00 to 1.15
implied    = max(1, round(base x growthMult x maturity x breadth))
```

- **TVL** — size: a launch is worth a share of the value already locked in.
- **Growth** — momentum, clamped: the snapshot's largest 7-day move is
  +4,448%, which is a spike, not a trend; the clamp at +150% keeps one
  spike from buying the board. Weight 0.6, so growth moves value but never
  outruns size.
- **Maturity** — pent-up launch value: each year with no token adds to the
  launch still owed, from 0.6 at listing to 1.0 at three years. Past three
  years it eases back to 0.85 by seven years: a very long run with no token
  also shows the launch may never come. The penalty is capped at 15%.
  Age is days since `listed_at`; unknown age uses 365 days.
- **Breadth** — distribution: more chains means more wallets at launch,
  capped at five extra chains (+15%) so a 45-chain listing cannot buy the
  top on its own.

No protocol name is special-cased. The same function scores every row, and
the dashboard recomputes each row from the same figures and checks the
number `board.json` carries.

## Farm plans

Six steps per protocol, derived from its own record — category, chains,
TVL, age — never from a hand-written list of names:

1. Fresh wallet, seed offline.
2. Main action for the category (supply, provide liquidity, stake, deposit
   margin, mint the yield asset, …) with capital by TVL tier
   ($50 / $100 / $150 / $250) and the chain named.
3. A weekly qualifying action, also category-specific.
4. Hold 30–60 days by age (younger protocols get the longer window).
5. The category's risk, named concretely (impermanent loss, liquidation,
   depeg, issuer risk, slashing, bridge delay, …) with a mitigation.
6. Claim only from the protocol's own published link, and keep a farm log.

Each step states its cost and its time. Steps are 20–600 characters, as the
gate requires.

## What the board does not claim

Implied value is the entry's own model, never a price and never a
prediction that a token will launch, or when. A protocol that "records no
token" is described exactly that way — the record is not proof it has none.
