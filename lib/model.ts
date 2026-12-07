// Token Radar's model, version radar-2: one sealed snapshot in, one ranked board out.
//
// The board ranks every protocol that passes the watchlist rule's observable parts,
// plus every pre-token protocol above the floor that is not an exchange and not the
// one exchange-branded bridge at the floor (okx-xbtc, a BTC bridge branded by an
// exchange, at $50.9M — the only exchange-branded product in the above-floor set).
// That is the whole rankable universe, not a TVL-capped sample: all 40 watchlist
// slugs plus 202 early rows (64 above the floor, 138 below it), 242 rows in all.
// A protocol is pre-token when its record carries no token (no market
// cap, no CoinGecko id, no symbol); live-token protocols are kept apart and shown with
// the market's own values, never mixed into the ranking.
//
// The dashboard accounts for the whole snapshot, not just the ranked rows: 758
// protocols in, 342 pre-token, 242 ranked, 100 pre-token set aside (exchanges,
// the one exchange-branded bridge at the floor, and below-floor bridges, liquid
// staking, versioned and wrapped products — each named with its reason), and all
// 416 live-token protocols listed with their market caps. Nothing in the snapshot
// is uncounted; the board's 242 rows are the rankable pre-token universe, and the
// page says what the other 516 are. Above the $50M floor, 132 protocols record no
// token: 40 are on the watchlist, 64 more are ranked in the early radar, and 28
// are set aside (27 exchanges and okx-xbtc) — so the board covers 104 of the 104
// pre-token protocols above the floor that are not exchanges.
//
// Implied value follows only from the snapshot's own figures — TVL, seven-day growth,
// age with no token, and chain breadth — and never from a protocol's name:
//
//   base       = tvl_usd x BASE_MULTIPLE
//   growth     = clamp(change_7d, -80, 150) per cent
//   growthMult = 1 + (growth / 100) x GROWTH_WEIGHT
//   maturity   = 0.6 + min(age, 1095) / 1095 x 0.4          while age <= 3 years
//              = 1.0 - 0.15 x min(age - 1095, 1460) / 1460   after that, down to 0.85
//   breadth    = 1 + 0.03 x min(chains - 1, 5)              1.00 to 1.15
//   implied    = max(1, round(base x growthMult x maturity x breadth))
//
// Why these four terms. TVL is the protocol's size: a launch is worth a share of the
// value already locked in it. Growth is momentum: a protocol gaining TVL is gaining the
// users a token would reward. Maturity is pent-up launch value: each year a protocol
// runs with no token adds to the launch it still owes — but only to a point. Past three
// years the curve turns down a little, because a protocol that has run five years with
// no token is also showing it may never issue one; the penalty is capped at 15%, so age
// never dominates size. Breadth is distribution: a protocol live on more chains reaches
// more wallets at launch, capped at five extra chains so a 45-chain listing cannot buy
// the top of the board on its own. Age unknown uses 365 days. No name is special-cased.
//
// One limit is stated, not hidden: the snapshot carries no parentProtocol field, so the
// observable rule cannot apply that part of the house's watchlist rule to the early rows.
// A few early rows may in fact be a product of another protocol; the dashboard says so.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  maturity_decay: number;
  maturity_decay_days: number;
  unknown_age_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.6,
  growth_floor: -80,
  growth_cap: 150,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  maturity_decay: 0.15,
  maturity_decay_days: 1460,
  unknown_age_days: 365,
  breadth_per_chain: 0.03,
  breadth_max_chains: 5,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-2';

// The Live token view carries every live-token protocol, by market cap — the whole
// live set (416 here), not a sample: the board's separation of live from pre-token
// is complete, and 242 ranked + 100 set aside + 416 live = all 758 in the snapshot.

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
}

/** One pre-token protocol the watchlist rule sets aside, with the reason named. */
export interface ExcludedRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** The snapshot's full accounting: every protocol counted, nothing hidden. */
export interface Coverage {
  snapshot_protocols: number;
  pre_token: number;
  live_token: number;
  ranked: number;
  excluded: number;
  above_floor_pre_token: number;
  above_floor_watchlist: number;
  above_floor_rankable_not_watchlist: number;
  above_floor_excluded: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  watchlist: string[];
  rows: RadarRow[];
  live: LiveRow[];
  coverage: Coverage;
  excluded: ExcludedRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The four multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; breadthMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  let maturityMult: number;
  if (ageForModel <= model.maturity_days) {
    maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  } else {
    const over = Math.min(ageForModel - model.maturity_days, model.maturity_decay_days);
    maturityMult = (model.maturity_floor + model.maturity_range) - model.maturity_decay * (over / model.maturity_decay_days);
  }
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_chains);
  const breadthMult = 1 + extraChains * model.breadth_per_chain;
  const base = protocol.tvl_usd * model.base_multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * breadthMult));
  return { implied, growthPct, growthMult, maturityMult, breadthMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories the watchlist rule leaves out: wrapped, staked or bridged products, and exchanges. */
const EXCLUDED_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** Whole words that mark a wrapped or staked product, and exchange names at the start. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and passing every observable
 * part of the watchlist rule. The rule's parentProtocol part cannot be applied here —
 * the snapshot does not carry it — and the model says so in its header comment.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIX.test(p.name)) return false;
  return true;
}

/**
 * The round-4 above-floor inclusion: a pre-token protocol above the floor is ranked
 * even when the watchlist rule's observable parts leave it out — unless it is an
 * exchange (a bourse is not a token-launch candidate) or okx-xbtc, the one
 * exchange-branded bridge sitting at the floor ($50.9M). The scoring function is
 * untouched: the same radar-2 arithmetic scores every ranked row, whatever brought
 * it onto the board.
 */
export function isAboveFloorInclusion(p: SnapshotProtocol, floorUsd: number): boolean {
  if (!isPreToken(p)) return false;
  if (p.tvl_usd < floorUsd) return false;
  if (p.category === 'CEX') return false;
  if (p.slug === 'okx-xbtc') return false;
  return true;
}

/** Why a pre-token protocol is set aside, or null when it is ranked. The checks run
 * in the order that names the reason: the floor exception first (okx-xbtc is the only
 * protocol it catches), then the watchlist rule's parts, in the same order as
 * isRankable, so the reason names the first one that leaves the protocol out. */
export function exclusionReason(p: SnapshotProtocol, floorUsd: number): string | null {
  if (!isPreToken(p)) return null;
  if (isRankable(p) || isAboveFloorInclusion(p, floorUsd)) return null;
  if (p.slug === 'okx-xbtc') return 'Exchange-branded bridge at the floor';
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return `Category ${p.category} is left out by the watchlist rule`;
  if (VERSIONED.test(p.name)) return 'Name ends in a version marker';
  if (WRAPPED_WORD.test(p.name)) return 'Wrapped or staked product';
  if (EXCHANGE_PREFIX.test(p.name)) return 'Exchange name';
  return null;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable protocol, above the floor or below it — the
  // whole aligned universe, not a TVL-capped sample. Sixty-four rankable protocols sit
  // above the floor without being on the watchlist: 20 pass the watchlist rule's
  // observable parts (the house rule leaves them out on its parent-protocol part,
  // which the snapshot does not carry) and 44 more are ranked by the above-floor
  // inclusion — bridges, liquid staking and other products above the floor that are
  // not exchanges. The board ranks them too, and the model says so. A chosen
  // protocol stays chosen.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && (isRankable(p) || isAboveFloorInclusion(p, snapshot.floor_usd))) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: model.base_multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      breadth_multiplier: round4(s.breadthMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's main action, weekly action and risk, in the words a farmer can follow. */
interface CategoryPlaybook {
  action: (name: string, capital: number, chain: string) => string;
  weekly: (name: string, chain: string) => string;
  risk: (name: string) => string;
}

function playbookFor(p: SnapshotProtocol): CategoryPlaybook {
  const c = (p.category ?? '').toLowerCase();
  const has = (...words: string[]): boolean => words.some((w) => c.includes(w));
  if (has('lend', 'cdp', 'collateral', 'uncollateralized')) {
    return {
      action: (n, k, ch) => `Supply $${k} of USDC to ${n} on ${ch} as collateral and borrow a small amount against it.`,
      weekly: (n) => `Repay a little of the borrow on ${n}, then borrow it back, so the position shows fresh activity.`,
      risk: () => `Liquidation: if the collateral falls, the position can be liquidated. Keep the loan under half the collateral value.`,
    };
  }
  if (has('dex', 'liquidity manager', 'leveraged farm')) {
    return {
      action: (n, k, ch) => `Provide $${k} of liquidity to ${n}'s main pool on ${ch} in the pair with the deepest TVL.`,
      weekly: (n) => `Swap a small amount through a different pair on ${n} so the wallet shows trading as well as liquidity.`,
      risk: () => `Impermanent loss: if the pair's prices move apart, the position is worth less than holding. Use the deepest pair, not a thin one.`,
    };
  }
  if (has('bridge', 'cross chain')) {
    return {
      action: (n, k, ch) => `Bridge $${k} of USDC to ${ch} through ${n} and use the bridged funds in its app.`,
      weekly: (n) => `Bridge a small amount back the other way through ${n} so the wallet shows two-way use.`,
      risk: () => `Bridge delay: a bridge can hold funds for hours if its relayer stalls. Never bridge money you need the same day.`,
    };
  }
  if (has('staking', 'restak')) {
    return {
      action: (n, k, ch) => `Stake $${k} of the chain's staking asset through ${n} on ${ch} and keep the receipt token.`,
      weekly: (n) => `Claim the staking rewards on ${n} once a week and restake them instead of selling.`,
      risk: () => `Slashing and lock-up: a validator fault can cut the stake, and unstaking can take days. Stake only what can stay locked.`,
    };
  }
  if (has('perpetual', 'derivative', 'basis trading')) {
    return {
      action: (n, k, ch) => `Deposit $${k} of USDC as margin on ${n} on ${ch} and open one small hedge, not a leveraged bet.`,
      weekly: (n) => `Close the hedge on ${n} and open a fresh one at a smaller size, so the wallet shows repeated use.`,
      risk: () => `Liquidation on leverage: a fast move can wipe margin. Keep leverage at 2x or less and the position small.`,
    };
  }
  if (has('prediction')) {
    return {
      action: (n, k, ch) => `Fund $${k} and place one market position on ${n} on ${ch}, on a market that resolves within a month.`,
      weekly: (n) => `Place one small position on a new market on ${n} each week instead of adding to the same one.`,
      risk: () => `A prediction market can resolve against you in full. Treat each position as spent money, not an investment.`,
    };
  }
  if (has('curator', 'allocator', 'yield aggregator', 'yield')) {
    return {
      action: (n, k, ch) => `Deposit $${k} into a ${n} vault on ${ch} and keep the vault shares, not the underlying.`,
      weekly: (n) => `Move a small amount between two vaults on ${n} so the wallet shows more than one deposit.`,
      risk: () => `Vault strategy risk: a vault's strategy can lose money in a bad week. Read what the vault holds before depositing.`,
    };
  }
  if (has('stable', 'dual-token')) {
    return {
      action: (n, k, ch) => `Mint or deposit $${k} of the stable asset through ${n} on ${ch} and hold it in the wallet.`,
      weekly: (n) => `Top up the stable position on ${n} by a small amount each week rather than in one lump.`,
      risk: () => `Depeg risk: a stable asset can trade below its peg. Check its peg history before minting a large amount.`,
    };
  }
  if (has('rwa')) {
    return {
      action: (n, k, ch) => `Mint $${k} of the protocol's yield-bearing asset on ${ch} through ${n} and hold it.`,
      weekly: (n) => `Claim the yield the asset accrues on ${n} once a week and hold it in the same wallet.`,
      risk: () => `Issuer risk: a real-world asset depends on its issuer staying solvent. Check who issues it and how it is audited.`,
    };
  }
  if (has('insurance')) {
    return {
      action: (n, k, ch) => `Buy $${k} of cover from ${n} on ${ch} for a protocol you already use, and keep the policy.`,
      weekly: (n) => `Check the active cover on ${n} each week and renew it before it lapses.`,
      risk: () => `A claim can be refused if the loss is outside the cover's terms. Read the terms before buying.`,
    };
  }
  if (has('chain')) {
    return {
      action: (n, k, ch) => `Bridge $${k} of USDC to ${n} and use it in two of the chain's own apps, not just one.`,
      weekly: (n) => `Make one transaction a week on ${n} in a different app, so the wallet shows chain-wide use.`,
      risk: () => `A new chain can halt or roll back. Keep only farming funds on it, never a main balance.`,
    };
  }
  return {
    action: (n, k, ch) => `Deposit $${k} of USDC into ${n} on ${ch} and keep the position open.`,
    weekly: (n) => `Make one qualifying action a week on ${n}, such as a deposit, a swap or a vote.`,
    risk: () => `Smart-contract risk: the protocol's code can hold a bug. Keep the position small and never farm with borrowed money.`,
  };
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age), never from a
 * hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const book = playbookFor(p);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: book.action(p.name, capital, chain),
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: book.weekly(p.name, chain),
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: book.risk(p.name),
      cost: 'nothing to check, and it can save the whole position',
      time: '10 minutes',
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, then write the wallet, the dates and every transaction in a farm log.`,
      cost: 'no fee to check, and never pay to claim',
      time: '15 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view.
 * Every live-token protocol is listed, exchanges included: they already trade, so
 * their market cap is a fact. The CEX exclusion belongs to the launch ranking, not
 * to the list of what already trades. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p))
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  // The full accounting: every protocol in the snapshot, in exactly one bucket.
  const preCount = snapshot.protocols.filter(isPreToken).length;
  const excluded: ExcludedRow[] = snapshot.protocols
    .filter((p) => isPreToken(p) && !isRankable(p) && !isAboveFloorInclusion(p, snapshot.floor_usd))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      reason: exclusionReason(p, snapshot.floor_usd) ?? 'Left out by the watchlist rule',
    }));
  const aboveFloorPre = snapshot.protocols.filter((p) => isPreToken(p) && p.tvl_usd >= snapshot.floor_usd).length;
  const aboveFloorRankableNotWatch = board.filter((r) => !snapshot.watchlist.includes(r.slug) && r.tvl_usd >= snapshot.floor_usd).length;
  const aboveFloorExcluded = excluded.filter((e) => e.tvl_usd >= snapshot.floor_usd).length;
  const coverage: Coverage = {
    snapshot_protocols: snapshot.protocols.length,
    pre_token: preCount,
    live_token: snapshot.protocols.length - preCount,
    ranked: board.length,
    excluded: excluded.length,
    above_floor_pre_token: aboveFloorPre,
    above_floor_watchlist: snapshot.watchlist.length,
    above_floor_rankable_not_watchlist: aboveFloorRankableNotWatch,
    above_floor_excluded: aboveFloorExcluded,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    watchlist: snapshot.watchlist.slice(),
    rows: board.map(radarRow),
    live,
    coverage,
    excluded,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
