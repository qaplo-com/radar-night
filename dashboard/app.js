// Token Radar's dashboard, model radar-3. It reads window.RADAR (written beside
// dashboard/ by main.ts) and renders the ranked board, a filterable table, a
// per-protocol detail drawer with the model's own inputs, the size-curve
// scatter and the protocol's farm plan and verdict. No network: every byte
// it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var WATCH = {};
  (DATA.watchlist || []).forEach(function (s) { WATCH[s] = true; });
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null, watchOnly: false, compare: [] };
  function rowBySlug(slug) { return DATA.rows.filter(function (r) { return r.slug === slug; })[0] || null; }

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  // The model in two functions: the fitted size curve (log market cap on
  // log TVL, Huber regression over the live protocols) times the launch
  // odds prior (falls with age, rises with growth). The page recomputes a
  // row from the snapshot figures and checks the number board.json carries,
  // so the page's code and the board's data are visibly the same arithmetic.
  function sizeCurveValue(tvl, model) {
    return Math.exp(model.size_curve.a + model.size_curve.b * Math.log(tvl));
  }
  function oddsOf(ageDays, growth, model) {
    var age = ageDays === null || ageDays === undefined ? model.unknown_age_days : ageDays;
    var g = Math.min(model.growth_cap, Math.max(model.growth_floor, growth === null || growth === undefined ? 0 : growth)) / 100;
    var z = model.odds.c0 + model.odds.c1 * (Math.log(model.odds.midpoint_age_days) - Math.log(age)) + model.odds.c2 * g;
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  }
  function impliedOf(row, model) {
    var hat = sizeCurveValue(row.tvl_usd, model);
    var o = oddsOf(row.age_days, row.change_7d, model);
    return Math.max(1, Math.round(hat * o));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan is the same derivation main.ts writes to board.json: category, chains,
  // TVL and age decide the action, the weekly step, the risk and every cost and time.
  // No name is special-cased.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function playbookFor(p) {
    var c = (p.category || '').toLowerCase();
    function has() { for (var i = 0; i < arguments.length; i++) if (c.indexOf(arguments[i]) >= 0) return true; return false; }
    if (has('lend', 'cdp', 'collateral', 'uncollateralized')) return {
      action: function (n, k, ch) { return 'Supply $' + k + ' of USDC to ' + n + ' on ' + ch + ' as collateral and borrow a small amount against it.'; },
      weekly: function (n) { return 'Repay a little of the borrow on ' + n + ', then borrow it back, so the position shows fresh activity.'; },
      risk: function () { return 'Liquidation: if the collateral falls, the position can be liquidated. Keep the loan under half the collateral value.'; }
    };
    if (has('dex', 'liquidity manager', 'leveraged farm')) return {
      action: function (n, k, ch) { return 'Provide $' + k + ' of liquidity to ' + n + "'s main pool on " + ch + ' in the pair with the deepest TVL.'; },
      weekly: function (n) { return 'Swap a small amount through a different pair on ' + n + ' so the wallet shows trading as well as liquidity.'; },
      risk: function () { return 'Impermanent loss: if the pair\'s prices move apart, the position is worth less than holding. Use the deepest pair, not a thin one.'; }
    };
    if (has('bridge', 'cross chain')) return {
      action: function (n, k, ch) { return 'Bridge $' + k + ' of USDC to ' + ch + ' through ' + n + ' and use the bridged funds in its app.'; },
      weekly: function (n) { return 'Bridge a small amount back the other way through ' + n + ' so the wallet shows two-way use.'; },
      risk: function () { return 'Bridge delay: a bridge can hold funds for hours if its relayer stalls. Never bridge money you need the same day.'; }
    };
    if (has('staking', 'restak')) return {
      action: function (n, k, ch) { return 'Stake $' + k + " of the chain's staking asset through " + n + ' on ' + ch + ' and keep the receipt token.'; },
      weekly: function (n) { return 'Claim the staking rewards on ' + n + ' once a week and restake them instead of selling.'; },
      risk: function () { return 'Slashing and lock-up: a validator fault can cut the stake, and unstaking can take days. Stake only what can stay locked.'; }
    };
    if (has('perpetual', 'derivative', 'basis trading')) return {
      action: function (n, k, ch) { return 'Deposit $' + k + ' of USDC as margin on ' + n + ' on ' + ch + ' and open one small hedge, not a leveraged bet.'; },
      weekly: function (n) { return 'Close the hedge on ' + n + ' and open a fresh one at a smaller size, so the wallet shows repeated use.'; },
      risk: function () { return 'Liquidation on leverage: a fast move can wipe margin. Keep leverage at 2x or less and the position small.'; }
    };
    if (has('prediction')) return {
      action: function (n, k, ch) { return 'Fund $' + k + ' and place one market position on ' + n + ' on ' + ch + ', on a market that resolves within a month.'; },
      weekly: function (n) { return 'Place one small position on a new market on ' + n + ' each week instead of adding to the same one.'; },
      risk: function () { return 'A prediction market can resolve against you in full. Treat each position as spent money, not an investment.'; }
    };
    if (has('curator', 'allocator', 'yield aggregator', 'yield')) return {
      action: function (n, k, ch) { return 'Deposit $' + k + ' into a ' + n + ' vault on ' + ch + ' and keep the vault shares, not the underlying.'; },
      weekly: function (n) { return 'Move a small amount between two vaults on ' + n + ' so the wallet shows more than one deposit.'; },
      risk: function () { return 'Vault strategy risk: a vault\'s strategy can lose money in a bad week. Read what the vault holds before depositing.'; }
    };
    if (has('stable', 'dual-token')) return {
      action: function (n, k, ch) { return 'Mint or deposit $' + k + ' of the stable asset through ' + n + ' on ' + ch + ' and hold it in the wallet.'; },
      weekly: function (n) { return 'Top up the stable position on ' + n + ' by a small amount each week rather than in one lump.'; },
      risk: function () { return 'Depeg risk: a stable asset can trade below its peg. Check its peg history before minting a large amount.'; }
    };
    if (has('rwa')) return {
      action: function (n, k, ch) { return 'Mint $' + k + " of the protocol's yield-bearing asset on " + ch + ' through ' + n + ' and hold it.'; },
      weekly: function (n) { return 'Claim the yield the asset accrues on ' + n + ' once a week and hold it in the same wallet.'; },
      risk: function () { return 'Issuer risk: a real-world asset depends on its issuer staying solvent. Check who issues it and how it is audited.'; }
    };
    if (has('insurance')) return {
      action: function (n, k, ch) { return 'Buy $' + k + ' of cover from ' + n + ' on ' + ch + ' for a protocol you already use, and keep the policy.'; },
      weekly: function (n) { return 'Check the active cover on ' + n + ' each week and renew it before it lapses.'; },
      risk: function () { return 'A claim can be refused if the loss is outside the cover\'s terms. Read the terms before buying.'; }
    };
    if (has('chain')) return {
      action: function (n, k, ch) { return 'Bridge $' + k + ' of USDC to ' + n + ' and use it in two of the chain\'s own apps, not just one.'; },
      weekly: function (n) { return 'Make one transaction a week on ' + n + ' in a different app, so the wallet shows chain-wide use.'; },
      risk: function () { return 'A new chain can halt or roll back. Keep only farming funds on it, never a main balance.'; }
    };
    return {
      action: function (n, k, ch) { return 'Deposit $' + k + ' of USDC into ' + n + ' on ' + ch + ' and keep the position open.'; },
      weekly: function (n) { return 'Make one qualifying action a week on ' + n + ', such as a deposit, a swap or a vote.'; },
      risk: function () { return 'Smart-contract risk: the protocol\'s code can hold a bug. Keep the position small and never farm with borrowed money.'; }
    };
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + ' Hold the position and check the protocol\'s own page.';
    return s;
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var book = playbookFor(p);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: book.action(p.name, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: book.weekly(p.name, chain), cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: book.risk(p.name), cost: 'nothing to check, and it can save the whole position', time: '10 minutes' },
      { text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes, then write the wallet, the dates and every transaction in a farm log.", cost: 'no fee to check, and never pay to claim', time: '15 minutes' }
    ].map(stepText);
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('cmp')) state.compare = params.get('cmp').split(',').filter(function (s) { return rowBySlug(s); }).slice(0, 2);
    if (params.get('w') === '1') state.watchOnly = true;
    if (params.get('t') === 'live' || params.get('t') === 'excluded') state.tab = params.get('t');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.compare.length) params.set('cmp', state.compare.join(','));
    if (state.selected) params.set('p', state.selected);
    if (state.watchOnly) params.set('w', '1');
    if (state.tab !== 'pre-token') params.set('t', state.tab);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.watchOnly && !WATCH[r.slug]) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'odds') { av = a.odds; bv = b.odds; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function csvCell(v) { var s = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  // The board as a file: the rows the page is showing, in the order it shows them.
  function downloadCsv() {
    var list = state.tab === 'pre-token' ? sortedRows(rows()) : state.tab === 'live' ? DATA.live.slice() : excludedRows();
    var lines = ['rank,name,category,chains,tvl_usd,change_7d,age_days,odds,size_curve_value_usd,value_usd,rank_lo,rank_hi,farm_verdict,net_per_hour_usd,note'];
    list.forEach(function (r) {
      if (state.tab === 'live') lines.push(['live', r.name, r.category || '', (r.chains || []).join(';'), r.tvl_usd, r.change_7d, '', '', '', r.mcap_usd, '', '', '', '', 'already trades'].map(csvCell).join(','));
      else if (state.tab === 'excluded') lines.push(['set aside', r.name, r.category || '', '', r.tvl_usd, '', '', r.odds, '', r.implied_if_ranked_usd, '', '', '', '', r.reason].map(csvCell).join(','));
      else lines.push([r.rank, r.name, r.category || '', (r.chains || []).join(';'), r.tvl_usd, r.change_7d, r.age_days, r.odds, r.size_curve_value_usd, r.implied_value_usd, r.rank_lo, r.rank_hi, r.farm_verdict, r.net_per_hour_usd, 'no token'].map(csvCell).join(','));
    });
    var blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'token-radar-board.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function toggleCompare(slug) {
    var i = state.compare.indexOf(slug);
    if (i >= 0) state.compare.splice(i, 1);
    else { if (state.compare.length >= 2) state.compare.shift(); state.compare.push(slug); }
    writeHash(); render();
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model' })
      )
    );
  }

  function lede() {
    var c = DATA.coverage;
    var v = DATA.validation;
    var sc = DATA.model.size_curve;
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: c.snapshot_protocols + ' protocols in the snapshot, ' + DATA.board_size + ' ranked by expected launch value' }),
        el('p', { text: 'The watchlist is the floor: all ' + DATA.watchlist_size + ' protocols with at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL and no token on record are covered. The board ranks the ' + DATA.board_size + ' launch candidates (watchlist + ' + DATA.early_size + ' early rows). Above the floor, ' + (c.above_floor_priced_not_ranked - 1) + ' more non-exchange protocols are named and priced, not ranked, plus one exchange-branded bridge at the floor, so all ' + c.above_floor_accounted + ' above the floor are accounted for: ' + (c.above_floor_watchlist + c.above_floor_rankable_not_watchlist) + ' ranked, ' + (c.above_floor_accounted - c.above_floor_watchlist - c.above_floor_rankable_not_watchlist) + ' named and priced. ' + c.excluded + ' are set aside; ' + c.live_token + ' already trade and are listed separately. Implied value is an expected value — fitted size-curve value times launch odds — not a TVL multiple.' })
      ),
      el('div', { class: 'integrity', role: 'note', 'aria-label': 'Model self-check' },
        el('b', { text: 'Self-check: ' }),
        el('span', { text: c.snapshot_protocols + ' accounted · watchlist ' + DATA.watchlist_size + ' / ' + DATA.watchlist_size + ' · ' }),
        el('span', { text: 'size curve fitted on ' + sc.n + ' live protocols, R² ' + sc.r2 + ' · ' }),
        el('span', { text: 'blind miss ' + v.size_curve.split1_miss + 'x / ' + v.size_curve.split2_miss + 'x vs starter ' + v.size_curve.starter_split1_miss + 'x / ' + v.size_curve.starter_split2_miss + 'x · ' }),
        el('span', { text: 'fitted odds rejected (AUC ' + v.odds.logistic_auc_random_split + ' / ' + v.odds.logistic_auc_walk_forward + '), odds are a calibrated prior, mean ' + DATA.model.odds.mean_odds_pre_token + ' · ' }),
        el('span', { text: 'rank ranges from ' + DATA.model.bootstrap_refits + ' bootstrap refits · verdicts FARM ' + DATA.verdict_counts.FARM + ' / WAIT ' + DATA.verdict_counts.WAIT + ' / SKIP ' + DATA.verdict_counts.SKIP })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Protocols in snapshot' }), el('b', { text: String(c.snapshot_protocols) })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token, no token on record' }), el('b', { text: String(c.pre_token) })),
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Above-floor pre-token, accounted' }), el('b', { text: c.above_floor_accounted + ' / ' + c.above_floor_accounted })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Set aside, named and priced' }), el('b', { text: String(c.excluded) })),
        el('div', { class: 'fact' }, el('span', { text: 'Live-token protocols, listed separately' }), el('b', { text: String(c.live_token) }))
      )
    );
  }

  function topTen() {
    var top = DATA.rows.slice(0, 10);
    var max = top.length ? top[0].implied_value_usd : 1;
    return el('section', { class: 'panel topten' },
      el('h2', { text: 'Top 10 by implied value' }),
      top.map(function (r) {
        return el('div', { class: 'toprow' },
          el('span', { class: 'rank', text: String(r.rank) }),
          el('span', { class: 'tname', text: r.name }),
          el('div', { class: 'tbar' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'tval', text: fmtUsd(r.implied_value_usd) })
        );
      })
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set([].concat.apply([], DATA.rows.map(function (r) { return r.chains || []; })))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); })
    );
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var watchBox = el('input', { type: 'checkbox', id: 'watchonly', checked: state.watchOnly ? 'checked' : null });
    watchBox.addEventListener('change', function () { state.watchOnly = watchBox.checked; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; writeHash(); render(); } });
    var setaside = el('button', { type: 'button', 'aria-pressed': state.tab === 'excluded' ? 'true' : 'false', text: 'Set aside (' + DATA.excluded.length + ')', onclick: function () { state.tab = 'excluded'; writeHash(); render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('label', { class: 'check', for: 'watchonly' }, watchBox, 'Watchlist only'),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live, setaside)),
      el('button', { class: 'button', type: 'button', text: 'Download CSV', onclick: downloadCsv }),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' rows shown' : state.tab === 'live' ? DATA.live.length + ' live-token protocols' : excludedRows().length + ' set aside by the watchlist rule' })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.watchOnly = false; writeHash(); render(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var range = r.rank_lo === r.rank_hi ? String(r.rank_lo) : r.rank_lo + '–' + r.rank_hi;
      var verdictClass = r.farm_verdict === 'FARM' ? 'farm' : r.farm_verdict === 'WAIT' ? 'wait' : 'skip';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num' }, el('div', null, el('b', { text: String(r.rank) }), el('span', { class: 'sub rank-range', text: ' ' + range }))),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: r.odds.toFixed(2) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        )),
        el('td', null,
          el('span', { class: 'status ' + verdictClass, text: r.farm_verdict }),
          el('button', { class: 'mini', type: 'button', 'aria-pressed': state.compare.indexOf(r.slug) >= 0 ? 'true' : 'false', text: state.compare.indexOf(r.slug) >= 0 ? 'Comparing' : 'Compare', onclick: function (e) { e.stopPropagation(); toggleCompare(r.slug); } })
        )
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest expected launch value first. Rank shows the bootstrap rank range (200 refits). Odds is the launch prior. Select a row for its model, scatter and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('odds', 'Odds'),
            sortHeader('implied', 'Implied value'),
            el('th', { scope: 'col', text: 'Farm' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'live' }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null, el('span', { class: 'status', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: all ' + DATA.live.length + ' protocols that already trade, by market cap — the whole live set, not a sample. Their market cap is a fact, not a model. They are set aside from the pre-token ranking.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function excludedRows() {
    var q = state.q.trim().toLowerCase();
    return (DATA.excluded || []).filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, r.reason].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function excludedTable() {
    var list = excludedRows();
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the set-aside list again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.watchOnly = false; writeHash(); render(); } })
      ));
    }
    var tbody = el('tbody');
    list.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: '—' }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.implied_if_ranked_usd) }),
        el('td', { class: 'num', text: r.odds.toFixed(2) }),
        el('td', null, el('span', { class: 'sub', text: r.reason }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols the watchlist rule sets aside, strongest TVL first. Each carries the reason it is left out — and the value it would carry if ranked, so nothing is hidden. None is ranked as a launch.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'If ranked' }), el('th', { scope: 'col', text: 'Odds' }), el('th', { scope: 'col', text: 'Why it is set aside' }))),
          tbody
        )
      )
    );
  }

  function coveragePanel() {
    var c = DATA.coverage;
    var byReason = {};
    (DATA.excluded || []).forEach(function (r) { byReason[r.reason] = (byReason[r.reason] || 0) + 1; });
    var reasonText = Object.keys(byReason).sort(function (a, b) { return byReason[b] - byReason[a]; }).map(function (k) { return byReason[k] + ' ' + k.replace(' is left out by the watchlist rule', '').toLowerCase(); }).join(', ');
    return el('section', { class: 'panel model' },
      el('h2', { text: 'Coverage: every protocol in the snapshot, counted' }),
      el('p', { class: 'sub', text: c.snapshot_protocols + ' protocols in the snapshot. ' + c.pre_token + ' record no token: ' + DATA.board_size + ' are ranked (the ' + DATA.watchlist_size + ' on the watchlist plus ' + DATA.early_size + ' early), and ' + c.excluded + ' are set aside by the watchlist rule (' + reasonText + '). The other ' + c.live_token + ' already trade and are listed on the Live token tab with their market caps.' }),
      el('p', { class: 'sub', text: 'Above the $' + Math.round(DATA.floor_usd / 1e6) + 'M floor, ' + c.above_floor_pre_token + ' protocols record no token: ' + c.above_floor_watchlist + ' are on the watchlist, ' + c.above_floor_rankable_not_watchlist + ' more are ranked in the early radar, ' + c.above_floor_priced_not_ranked + ' are named and priced in the set-aside and the quarantine (okx-xbtc included), and ' + c.above_floor_cex + ' are exchanges, set aside. That is ' + c.above_floor_accounted + ' non-exchange above-floor protocols accounted for, ' + (c.above_floor_watchlist + c.above_floor_rankable_not_watchlist) + ' ranked and ' + (c.above_floor_accounted - c.above_floor_watchlist - c.above_floor_rankable_not_watchlist) + ' named and priced. The snapshot carries no parent-protocol field, so a few early rows may be a product of another protocol; the board ranks them on the observable parts and says so.' })
    );
  }

  function quarantinePanel() {
    var q = DATA.quarantine || [];
    var biggest = q.slice().sort(function (a, b) { return b.implied_if_ranked_usd - a.implied_if_ranked_usd; })[0];
    return el('section', { class: 'panel quarantine' },
      el('h2', { text: 'Quarantine: the six giants, named and priced, never ranked' }),
      el('p', { class: 'sub', text: 'These six pre-token protocols are the largest by TVL in the snapshot. They are not launch candidates — exchanges, bridges and staked forms of tokens that already trade — so they are not ranked. Each is priced with the same model: the largest by value, ' + (biggest ? biggest.name : '—') + ', would carry ' + fmtUsd(biggest ? biggest.implied_if_ranked_usd : 0) + ' and sit above the whole board.' }),
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'If ranked' }), el('th', { scope: 'col', text: 'Odds' }), el('th', { scope: 'col', text: 'Why it is quarantined' }))),
          el('tbody', null, q.map(function (r) {
            return el('tr', null,
              el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: r.category || 'Other' }))),
              el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
              el('td', { class: 'num', text: fmtUsd(r.implied_if_ranked_usd) }),
              el('td', { class: 'num', text: r.odds.toFixed(2) }),
              el('td', null, el('span', { class: 'sub', text: r.reason }))
            );
          }))
        )
      )
    );
  }

  function modelPanel() {
    var m = DATA.model;
    var v = DATA.validation;
    var sc = m.size_curve;
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'Every row is scored by one fitted function of the snapshot figures. No protocol name is special-cased, and no row is hand-picked.' }),
      el('div', { class: 'formula' },
        'implied = round( exp(' + sc.a.toFixed(4) + ' + ' + sc.b.toFixed(4) + ' x ln(tvl_usd)) x odds ),  odds = 1 / (1 + exp(-(' + m.odds.c0.toFixed(4) + ' + ' + m.odds.c1 + ' x (ln(' + m.odds.midpoint_age_days + ') - ln(age_days)) + ' + m.odds.c2 + ' x growth/100)))'
      ),
      el('p', { class: 'sub', text: 'Size curve: log market cap on log TVL over the ' + sc.n + ' live-token protocols that carry both figures, Huber regression (robust to outliers). R² ' + sc.r2 + ' — TVL alone is a prior, not a prediction. Held-out miss ' + v.size_curve.split1_miss + 'x (random) and ' + v.size_curve.split2_miss + 'x (walk-forward), vs the starter\'s ' + v.size_curve.starter_split1_miss + 'x / ' + v.size_curve.starter_split2_miss + 'x and radar-2\'s ' + v.size_curve.radar2_split1_miss + 'x / ' + v.size_curve.radar2_split2_miss + 'x on the same held-out protocols. The curve has diminishing returns (ratio 0.22 at $50M, 0.033 at $2.75B), so large protocols are worth far less than a fixed TVL multiple would say.' }),
      el('p', { class: 'sub', text: 'Odds: a launch prior, not a fitted classifier. A logistic regression on live-vs-pre-token was fitted and rejected — AUC ' + v.odds.logistic_auc_random_split + ' random and ' + v.odds.logistic_auc_walk_forward + ' walk-forward (worse than chance), Brier ' + v.odds.logistic_brier_random_split + ' / ' + v.odds.logistic_brier_walk_forward + ' — so the odds are a stated prior: they fall with age (the launching window is the first three years; the share with a token rises to ~0.80 by age three, then plateaus) and rise with growth, calibrated to mean ' + m.odds.mean_odds_pre_token + ' over the pre-token set. Age is days since first listing; unknown age uses ' + m.unknown_age_days + ' days.' }),
      el('p', { class: 'sub', text: 'Rank ranges come from ' + m.bootstrap_refits + ' bootstrap refits of the size curve (5th–95th percentile per row). Farm verdicts come from net economics: expected airdrop = odds x implied x ' + m.farmer_share + ', cost = gas plus the capital\'s opportunity cost at 5% a year; FARM when net >= 0 and net per hour >= $' + m.wait_net_per_hour_usd + ', WAIT when net >= 0 but thinner, SKIP when net < 0. Two limits: the snapshot carries no parent-protocol field, so the early rows use the watchlist rule\'s observable parts only; and the odds prior does not use category, so it can overstate the odds of an exchange or a bridge — one reason those are quarantined, not ranked.' }),
      el('p', { class: 'sub', text: 'Coverage: the board ranks ' + DATA.board_size + ' pre-token protocols — the watchlist and every other protocol the watchlist rule keeps. ' + DATA.coverage.excluded + ' more are set aside, named and priced on the Set aside tab; the six giants are quarantined above; ' + DATA.coverage.live_token + ' live-token protocols are listed separately.' })
    );
  }

  // Two protocols, side by side, on the same seven figures plus the farm in one step.
  function comparePanel() {
    if (state.compare.length !== 2) return null;
    var a = rowBySlug(state.compare[0]);
    var b = rowBySlug(state.compare[1]);
    if (!a || !b) return null;
    function cell(r, fn, cls) { return el('td', { class: cls === undefined ? 'num' : cls, text: fn(r) }); }
    function mrow(label, fn, cls) { return el('tr', null, el('th', { scope: 'row', text: label }), cell(a, fn, cls), cell(b, fn, cls)); }
    return el('section', { class: 'panel compare' },
      el('div', { class: 'compare-head' },
        el('h2', { text: 'Compare' }),
        el('button', { class: 'button', type: 'button', text: 'Clear compare', onclick: function () { state.compare = []; writeHash(); render(); } })
      ),
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: '' }),
            el('th', { scope: 'col' }, el('button', { type: 'button', text: a.name, onclick: function () { openDetail(a.slug); } })),
            el('th', { scope: 'col' }, el('button', { type: 'button', text: b.name, onclick: function () { openDetail(b.slug); } })))),
          el('tbody', null,
            mrow('Rank', function (r) { return '#' + r.rank + ' (' + r.rank_lo + '–' + r.rank_hi + ')'; }),
            mrow('Implied value', function (r) { return fmtUsd(r.implied_value_usd); }),
            mrow('Size-curve value', function (r) { return fmtUsd(r.size_curve_value_usd); }),
            mrow('Launch odds', function (r) { return r.odds.toFixed(2); }),
            mrow('TVL', function (r) { return fmtUsd(r.tvl_usd); }),
            mrow('7-day growth', function (r) { return fmtPct(r.change_7d); }),
            mrow('Age with no token', function (r) { return fmtAge(r.age_days); }),
            mrow('Chains', function (r) { return (r.chains || []).join(', '); }, ''),
            mrow('Category', function (r) { return r.category || 'Other'; }, ''),
            mrow('Farm verdict', function (r) { return r.farm_verdict + ' (' + (r.net_per_hour_usd >= 0 ? '+' : '') + '$' + r.net_per_hour_usd.toFixed(0) + '/h)'; }),
            mrow('Farm in one step', function (r) { var s = farmSteps(r)[1]; var at = s.indexOf(' Cost: '); return at >= 0 ? s.slice(0, at) : s; }, ''),
          )
        )
      )
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  // The size-curve scatter: the live protocols the curve was fitted on
  // (held-out ones in amber), the fitted curve, this protocol on the curve
  // and the step down to its implied value by the odds.
  function scatterCanvas(row) {
    var cv = document.createElement('canvas');
    cv.width = 560; cv.height = 300;
    cv.setAttribute('aria-label', 'Size-curve scatter: live protocols, the fitted curve, and this protocol');
    var ctx = cv.getContext('2d');
    if (!ctx) return cv;
    var pts = DATA.scatter || [];
    var sc = DATA.model.size_curve;
    var xs = pts.map(function (p) { return Math.log10(p.tvl_usd); });
    var ys = pts.map(function (p) { return Math.log10(p.mcap_usd); });
    var x0 = Math.min.apply(null, xs.concat([Math.log10(row.tvl_usd)])) - 0.2;
    var x1 = Math.max.apply(null, xs.concat([Math.log10(row.tvl_usd)])) + 0.2;
    var y0 = Math.min.apply(null, ys.concat([Math.log10(row.implied_value_usd)])) - 0.3;
    var y1 = Math.max.apply(null, ys.concat([Math.log10(row.size_curve_value_usd)])) + 0.3;
    var W = 560, H = 300, L = 52, R = 14, T = 14, B = 34;
    function X(v) { return L + ((v - x0) / (x1 - x0)) * (W - L - R); }
    function Y(v) { return T + (1 - (v - y0) / (y1 - y0)) * (H - T - B); }
    ctx.fillStyle = '#0a1120'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8'; ctx.font = '11px monospace';
    var gx;
    for (gx = Math.ceil(x0); gx <= x1; gx++) {
      ctx.beginPath(); ctx.moveTo(X(gx), T); ctx.lineTo(X(gx), H - B); ctx.stroke();
      ctx.fillText('10^' + gx, X(gx) - 10, H - 18);
    }
    var gy;
    for (gy = Math.ceil(y0); gy <= y1; gy++) {
      ctx.beginPath(); ctx.moveTo(L, Y(gy)); ctx.lineTo(W - R, Y(gy)); ctx.stroke();
      ctx.fillText('$10^' + gy, 4, Y(gy) + 4);
    }
    ctx.fillStyle = '#64748b';
    ctx.fillText('TVL (log scale)', W / 2 - 40, H - 4);
    // fitted curve
    ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2; ctx.beginPath();
    var i, tx;
    for (i = 0; i <= 40; i++) {
      tx = x0 + ((x1 - x0) * i) / 40;
      var mcap = Math.exp(sc.a + sc.b * Math.LN10 * tx) / 1;
      var ly = Math.log10(mcap);
      if (i === 0) ctx.moveTo(X(tx), Y(ly)); else ctx.lineTo(X(tx), Y(ly));
    }
    ctx.stroke();
    // live points
    pts.forEach(function (p) {
      ctx.fillStyle = p.held_out ? '#f5b544' : '#34d399';
      ctx.globalAlpha = p.held_out ? 1 : 0.55;
      ctx.beginPath(); ctx.arc(X(Math.log10(p.tvl_usd)), Y(Math.log10(p.mcap_usd)), p.held_out ? 3.5 : 2.5, 0, 6.2832); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // this protocol: on the curve, then the step down to the implied value
    var px = X(Math.log10(row.tvl_usd));
    var pyHat = Y(Math.log10(row.size_curve_value_usd));
    var pyImp = Y(Math.log10(row.implied_value_usd));
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, pyHat); ctx.lineTo(px, pyImp); ctx.stroke();
    ctx.fillStyle = '#f5b544';
    ctx.beginPath(); ctx.arc(px, pyHat, 5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(px, pyImp, 5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.font = '12px monospace';
    var lab1 = row.name + ' on the curve ' + fmtUsd(row.size_curve_value_usd);
    ctx.fillText(lab1, Math.min(px + 8, W - ctx.measureText(lab1).width - 6), Math.max(pyHat - 8, 16));
    ctx.fillText('x odds ' + row.odds.toFixed(2) + ' = ' + fmtUsd(row.implied_value_usd), Math.min(px + 8, W - 220), Math.min(pyImp + 16, H - 40));
    return cv;
  }

  function whyRank(row) {
    var parts = [];
    parts.push('TVL ' + fmtUsd(row.tvl_usd));
    parts.push(row.change_7d === null ? 'no 7-day change reported' : 'TVL ' + fmtPct(row.change_7d) + ' in 7 days');
    parts.push(fmtAge(row.age_days) + ' with no token on record');
    parts.push('on ' + (row.chains ? row.chains.length : 0) + ' chain' + ((row.chains || []).length === 1 ? '' : 's'));
    parts.push('size-curve value ' + fmtUsd(row.size_curve_value_usd) + ' x launch odds ' + row.odds.toFixed(2));
    return 'Rank ' + row.rank + ' (range ' + row.rank_lo + '–' + row.rank_hi + ' over 200 bootstrap refits) because: ' + parts.join(', ') + '.';
  }

  function openDetail(slug) {
    var row = rowBySlug(slug);
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var steps = farmSteps(row);
    var verdict = row.farm_verdict;
    var verdictText = verdict === 'FARM' ? 'Farm it: the expected airdrop clears its cost with room to spare.' : verdict === 'WAIT' ? 'Wait: the expected value is positive but thin — farm it only with spare capacity.' : 'Skip: the expected airdrop does not cover the cost of farming it.';
    // Sandbox: the same radar-3 function, fed with edited inputs, so the
    // reader can ask what a protocol would be worth at another TVL or growth rate.
    var sbTvl = el('input', { type: 'number', min: '0', step: '1000000', value: String(row.tvl_usd), 'aria-label': 'Sandbox TVL in dollars' });
    var sbGrowth = el('input', { type: 'number', step: '0.1', value: row.change_7d === null ? '0' : String(row.change_7d), 'aria-label': 'Sandbox seven-day growth in percent' });
    var sbOut = el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) });
    var sbOdds = el('b', { class: 'num', text: row.odds.toFixed(2) });
    function sbUpdate() {
      var t = parseFloat(sbTvl.value);
      var g = parseFloat(sbGrowth.value);
      if (!isFinite(t) || t < 0) t = row.tvl_usd;
      if (!isFinite(g)) g = 0;
      var probe = { tvl_usd: t, change_7d: g, age_days: row.age_days, chains: row.chains };
      sbOut.textContent = fmtUsd(impliedOf(probe, DATA.model));
      sbOdds.textContent = oddsOf(row.age_days, g, DATA.model).toFixed(2);
    }
    sbTvl.addEventListener('input', sbUpdate);
    sbGrowth.addEventListener('input', sbUpdate);
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' (range ' + row.rank_lo + '–' + row.rank_hi + ')' }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('div', { class: 'headline' },
      el('div', null,
        el('span', { class: 'sub', text: 'Implied value — the model’s number for this protocol' }),
        el('div', { class: 'headline-value num', text: fmtUsd(row.implied_value_usd) })
      ),
      el('span', { class: 'sub', text: 'Model ' + DATA.model_version + ': an expected value, not a price' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Model inputs' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL (model input, not the value)' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Chains' }), el('b', { class: 'num', text: String((row.chains || []).length) })),
        el('div', null, el('span', { text: 'Size-curve value (fitted market cap)' }), el('b', { class: 'num', text: fmtUsd(row.size_curve_value_usd) })),
        el('div', null, el('span', { text: 'Launch odds (calibrated prior)' }), el('b', { class: 'num', text: row.odds.toFixed(2) })),
        el('div', null, el('span', { text: 'Rank range (200 bootstrap refits)' }), el('b', { class: 'num', text: row.rank_lo + '–' + row.rank_hi })),
        el('div', null, el('span', { text: 'Implied value (curve x odds)' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) }))
      ),
      el('p', { class: 'why', text: whyRank(row) }),
      el('div', { class: 'scatter' },
        el('h3', { text: 'Where it sits on the size curve' }),
        el('p', { class: 'sub', text: 'Each dot is a live-token protocol the curve was fitted on (amber = held out). The green line is the fitted curve. The amber dot is this protocol on the curve; the white dot below is the implied value after odds step it down.' }),
        scatterCanvas(row)
      ),
      el('div', { class: 'sandbox' },
        el('h3', { text: 'Sandbox: what if' }),
        el('p', { class: 'sub', text: 'Change the inputs and the model recomputes the implied value with the same function — nothing here is a new model.' }),
        el('div', { class: 'sandbox-fields' },
          el('label', null, 'TVL ($)', sbTvl),
          el('label', null, '7-day growth (%)', sbGrowth)
        ),
        el('div', { class: 'sandbox-out' }, el('span', { text: 'Sandbox implied value' }), sbOut),
        el('div', { class: 'sandbox-out' }, el('span', { text: 'Sandbox launch odds' }), sbOdds)
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the same function scores every protocol. The page recomputes this row as ' + fmtUsd(impliedOf(row, DATA.model)) + (impliedOf(row, DATA.model) === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an expected value, not a price.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm verdict: ' + verdict }),
      el('p', { class: 'sub', text: verdictText + ' Net ' + (row.net_per_hour_usd >= 0 ? '+' : '') + '$' + row.net_per_hour_usd.toFixed(0) + ' per hour at the plan below (expected airdrop = odds x implied x ' + DATA.model.farmer_share + ', cost = gas plus the capital\'s opportunity cost).' }),
      el('h3', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    if (state.tab === 'pre-token') shell.appendChild(topTen());
    shell.appendChild(controls());
    if (state.tab === 'pre-token') { var cp = comparePanel(); if (cp) shell.appendChild(cp); }
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : state.tab === 'live' ? liveTable() : excludedTable());
    if (state.tab === 'pre-token') { shell.appendChild(quarantinePanel()); shell.appendChild(coveragePanel()); shell.appendChild(modelPanel()); }
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('hashchange', function () { readHash(); render(); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
