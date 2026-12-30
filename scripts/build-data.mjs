// Builds data snapshots for the LUNA vs LUNC split dashboard. Run by the hourly GitHub Action.
// Writes:
//   data/snapshot.json  latest chain + market + exchange + TVL + governance snapshot (fallback for the browser)
//   data/history.json   daily price history since the May 2022 split, 365d market caps, supply and staking history
//   data/metrics.json   hourly recorded chain metrics (supply, bonded, staking ratio), kept for ~400 days
// Read-only public APIs. No keys.
import fs from "fs";

const root = new URL("../", import.meta.url);
const DATA = new URL("data/", root);
const SPLIT = "2022-05-28";
const DAY = 86400;

const CHAINS = {
  luna: {
    lcds: ["https://terra-rest.publicnode.com", "https://terra-lcd.publicnode.com", "https://terra2-api.meshrpc.com", "https://terra-api.polkachu.com"],
    archive: ["https://terra-api.polkachu.com"],
    priceId: "terra-luna-2", paprika: "luna-terra-v2", llama: "Terra2", blocksPerDay: 14400
  },
  lunc: {
    lcds: ["https://terra-classic-lcd.publicnode.com", "https://lcd.terra-classic.hexxagon.io", "https://api-lunc-lcd.binodes.com"],
    archive: [],
    priceId: "terra-luna", paprika: "luna-terra", llama: "Terra", blocksPerDay: 14400
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const warn = (...a) => console.warn("WARN", ...a);

async function getJson(url, opts = {}) {
  const tries = opts.tries || 3;
  let last;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), opts.timeoutMs || 30000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: Object.assign({ Accept: "application/json", "User-Agent": "luna-lunc-split-dashboard" }, opts.headers || {}) });
      const text = await res.text();
      if (!res.ok) { const e = new Error("HTTP " + res.status + " " + url); e.status = res.status; throw e; }
      return JSON.parse(text);
    } catch (e) {
      last = e;
      if (e.status && e.status < 500 && e.status !== 429) break;
      await sleep(1200 * (i + 1) * (e.status === 429 ? 4 : 1));
    } finally { clearTimeout(t); }
  }
  throw last;
}

async function lcd(chain, path, headers) {
  let last;
  for (const base of CHAINS[chain].lcds) {
    try { return await getJson(base + path, { headers, tries: 2 }); } catch (e) { last = e; }
  }
  throw last;
}

function readJson(name, fallback) {
  try { return JSON.parse(fs.readFileSync(new URL(name, DATA), "utf8")); } catch (e) { return fallback; }
}
function writeJson(name, obj) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(new URL(name, DATA), JSON.stringify(obj));
}
const num = (x) => (x == null || x === "" ? null : Number(x));
const dayOf = (sec) => new Date(sec * 1000).toISOString().slice(0, 10);
const iso = (d) => new Date(d).toISOString();

// ---------- chain snapshot ----------
async function chainSnapshot(chain) {
  const out = { ok: false, errors: [] };
  const tryGet = async (name, path) => {
    try { return await lcd(chain, path); } catch (e) { out.errors.push(name + ": " + e.message); return null; }
  };
  const latest = await tryGet("block", "/cosmos/base/tendermint/v1beta1/blocks/latest");
  if (latest) {
    out.height = Number(latest.block.header.height);
    out.blockTime = latest.block.header.time;
    out.chainId = latest.block.header.chain_id;
  }
  const supply = await tryGet("supply", "/cosmos/bank/v1beta1/supply/by_denom?denom=uluna");
  if (supply) out.supply = Number(supply.amount.amount) / 1e6;
  const pool = await tryGet("pool", "/cosmos/staking/v1beta1/pool");
  if (pool) {
    out.bonded = Number(pool.pool.bonded_tokens) / 1e6;
    out.notBonded = Number(pool.pool.not_bonded_tokens) / 1e6;
  }
  const infl = await tryGet("inflation", "/cosmos/mint/v1beta1/inflation");
  if (infl) out.inflation = Number(infl.inflation);
  const mint = await tryGet("mintParams", "/cosmos/mint/v1beta1/params");
  if (mint) { out.goalBonded = Number(mint.params.goal_bonded); out.blocksPerYear = Number(mint.params.blocks_per_year); }
  const prov = await tryGet("provisions", "/cosmos/mint/v1beta1/annual_provisions");
  if (prov) out.annualProvisions = Number(prov.annual_provisions) / 1e6;
  const dist = await tryGet("distParams", "/cosmos/distribution/v1beta1/params");
  if (dist) out.communityTax = Number(dist.params.community_tax);
  const sp = await tryGet("stakingParams", "/cosmos/staking/v1beta1/params");
  if (sp) { out.unbondingDays = parseInt(sp.params.unbonding_time, 10) / 86400; out.maxValidators = sp.params.max_validators; }
  const cp = await tryGet("communityPool", "/cosmos/distribution/v1beta1/community_pool");
  if (cp) { const u = (cp.pool || []).find((c) => c.denom === "uluna"); out.communityPool = u ? Number(u.amount) / 1e6 : 0; }
  try {
    const vals = [];
    let next = null;
    for (let i = 0; i < 10; i++) {
      const j = await lcd(chain, "/cosmos/staking/v1beta1/validators?status=BOND_STATUS_BONDED&pagination.limit=200" + (next ? "&pagination.key=" + encodeURIComponent(next) : ""));
      vals.push(...(j.validators || []));
      next = j.pagination && j.pagination.next_key;
      if (!next) break;
    }
    const list = vals.map((v) => ({ moniker: v.description && v.description.moniker, tokens: Number(v.tokens) / 1e6, commission: Number(v.commission.commission_rates.rate), jailed: !!v.jailed }))
      .sort((a, b) => b.tokens - a.tokens);
    const total = list.reduce((s, v) => s + v.tokens, 0);
    out.activeValidators = list.length;
    out.topValidators = list.slice(0, 10).map((v, i) => ({ rank: i + 1, moniker: v.moniker, share: total ? v.tokens / total : null, commission: v.commission, tokens: v.tokens }));
    out.top1Share = total ? list[0].tokens / total : null;
    out.top10Share = total ? list.slice(0, 10).reduce((s, v) => s + v.tokens, 0) / total : null;
    // Nakamoto coefficient: validators needed to exceed 1/3 of bonded power
    let acc = 0, n = 0;
    for (const v of list) { acc += v.tokens; n++; if (acc > total / 3) break; }
    out.nakamoto = n;
    out.weightedCommission = total ? list.reduce((s, v) => s + v.tokens * v.commission, 0) / total : null;
  } catch (e) { out.errors.push("validators: " + e.message); }
  try {
    const j = await lcd(chain, "/ibc/core/channel/v1/channels?pagination.limit=2000");
    out.ibcChannels = (j.channels || []).length;
    out.ibcOpen = (j.channels || []).filter((c) => c.state === "STATE_OPEN").length;
  } catch (e) { out.errors.push("ibc: " + e.message); }
  if (chain === "lunc") {
    const tax = await tryGet("burnTax", "/terra/tax/v1beta1/burn_tax_rate");
    if (tax) out.burnTax = Number(tax.tax_rate);
    const tp = await tryGet("treasuryParams", "/terra/treasury/v1beta1/params");
    if (tp) { out.burnTaxSplit = Number(tp.params.burn_tax_split); out.oracleSplit = Number(tp.params.oracle_split); }
    const ox = await tryGet("oracle", "/terra/oracle/v1beta1/denoms/exchange_rates");
    if (ox) {
      out.oracle = {};
      for (const r of ox.exchange_rates || []) if (["uusd", "ueur", "ukrw", "usdr"].includes(r.denom)) out.oracle[r.denom] = Number(r.amount);
    }
    const ust = await tryGet("ustSupply", "/cosmos/bank/v1beta1/supply/by_denom?denom=uusd");
    if (ust) out.ustcSupply = Number(ust.amount.amount) / 1e6;
    try {
      const b = await lcd(chain, "/cosmos/bank/v1beta1/balances/terra1jgp27m8fykex4e4jtt0l7ze8q528ux2lh4zh0f?pagination.limit=500");
      const l = (b.balances || []).find((c) => c.denom === "uluna");
      const u = (b.balances || []).find((c) => c.denom === "uusd");
      out.oraclePool = { lunc: l ? Number(l.amount) / 1e6 : 0, ustc: u ? Number(u.amount) / 1e6 : 0 };
    } catch (e) { out.errors.push("oraclePool: " + e.message); }
  } else {
    out.burnTax = 0;
  }
  if (out.supply && out.bonded != null) out.bondedRatio = out.bonded / out.supply;
  // Staking APR from inflation: inflation / bonded ratio, after community tax. LUNC inflation is 0 (rewards come from the burn tax).
  if (out.inflation != null && out.bondedRatio) out.stakingApr = (out.inflation * (1 - (out.communityTax || 0))) / out.bondedRatio;
  out.ok = !!(out.supply && out.height);
  return out;
}

// ---------- prices ----------
async function prices() {
  const ids = "terra-luna-2,terra-luna,terrausd";
  try {
    const j = await getJson("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=" + ids + "&price_change_percentage=1h,24h,7d,30d");
    const pick = (id) => j.find((m) => m.id === id);
    const map = (m) => m && ({
      price: m.current_price, change1h: m.price_change_percentage_1h_in_currency, change24h: m.price_change_percentage_24h,
      change7d: m.price_change_percentage_7d_in_currency, change30d: m.price_change_percentage_30d_in_currency,
      high24h: m.high_24h, low24h: m.low_24h, volume24h: m.total_volume, marketCap: m.market_cap, rank: m.market_cap_rank,
      fdv: m.fully_diluted_valuation, circulating: m.circulating_supply, totalSupply: m.total_supply, ath: m.ath, athDate: m.ath_date,
      updated: m.last_updated
    });
    const luna = map(pick("terra-luna-2")), lunc = map(pick("terra-luna")), ustc = map(pick("terrausd"));
    if (luna && lunc) return { source: "CoinGecko", luna, lunc, ustc };
  } catch (e) { warn("CoinGecko markets failed", e.message); }
  try {
    const map = (d) => { const q = d.quotes.USD; return { price: q.price, change1h: q.percent_change_1h, change24h: q.percent_change_24h, change7d: q.percent_change_7d, change30d: q.percent_change_30d, volume24h: q.volume_24h, marketCap: q.market_cap, rank: d.rank, circulating: d.circulating_supply, totalSupply: d.total_supply, updated: d.last_updated }; };
    const [a, b, u] = await Promise.all([
      getJson("https://api.coinpaprika.com/v1/tickers/luna-terra-v2"),
      getJson("https://api.coinpaprika.com/v1/tickers/luna-terra"),
      getJson("https://api.coinpaprika.com/v1/tickers/ust-terrausd").catch(() => null)
    ]);
    return { source: "CoinPaprika", luna: map(a), lunc: map(b), ustc: u ? map(u) : null };
  } catch (e) { warn("CoinPaprika failed", e.message); }
  return null;
}

// ---------- exchanges ----------
const EXCHANGES = [
  { name: "Binance", luna: ["https://data-api.binance.vision/api/v3/ticker/price?symbol=LUNAUSDT", "https://api.binance.com/api/v3/ticker/price?symbol=LUNAUSDT"], lunc: ["https://data-api.binance.vision/api/v3/ticker/price?symbol=LUNCUSDT", "https://api.binance.com/api/v3/ticker/price?symbol=LUNCUSDT"], get: (j) => Number(j.price) },
  { name: "Gate", luna: "https://api.gateio.ws/api/v4/spot/tickers?currency_pair=LUNA_USDT", lunc: "https://api.gateio.ws/api/v4/spot/tickers?currency_pair=LUNC_USDT", get: (j) => Number(j[0].last) },
  { name: "MEXC", luna: "https://api.mexc.com/api/v3/ticker/price?symbol=LUNAUSDT", lunc: "https://api.mexc.com/api/v3/ticker/price?symbol=LUNCUSDT", get: (j) => Number(j.price) },
  { name: "Bitget", luna: "https://api.bitget.com/api/v2/spot/market/tickers?symbol=LUNAUSDT", lunc: "https://api.bitget.com/api/v2/spot/market/tickers?symbol=LUNCUSDT", get: (j) => Number(j.data[0].lastPr) },
  { name: "KuCoin", luna: "https://api.kucoin.com/api/v1/market/orderbook/level1?symbol=LUNA-USDT", lunc: "https://api.kucoin.com/api/v1/market/orderbook/level1?symbol=LUNC-USDT", get: (j) => Number(j.data.price) },
  { name: "OKX", luna: "https://www.okx.com/api/v5/market/ticker?instId=LUNA-USDT", lunc: null, get: (j) => Number(j.data[0].last) },
  { name: "HTX", luna: "https://api.huobi.pro/market/detail/merged?symbol=lunausdt", lunc: "https://api.huobi.pro/market/detail/merged?symbol=luncusdt", get: (j) => Number(j.tick.close) },
  { name: "Bybit", luna: "https://api.bybit.com/v5/market/tickers?category=spot&symbol=LUNAUSDT", lunc: "https://api.bybit.com/v5/market/tickers?category=spot&symbol=LUNCUSDT", get: (j) => Number(j.result.list[0].lastPrice) }
];
async function exchanges() {
  const out = { at: iso(Date.now()), luna: [], lunc: [] };
  await Promise.all(EXCHANGES.map(async (ex) => {
    for (const c of ["luna", "lunc"]) {
      if (!ex[c]) continue;
      try {
        const urls = [].concat(ex[c]);
        let j = null, err = null;
        for (const u of urls) { try { j = await getJson(u, { tries: 2, timeoutMs: 15000 }); break; } catch (e) { err = e; } }
        if (!j) throw err;
        const p = ex.get(j);
        if (p > 0 && isFinite(p)) out[c].push({ name: ex.name, price: p });
      } catch (e) { warn("exchange", ex.name, c, e.message); }
    }
  }));
  for (const c of ["luna", "lunc"]) out[c].sort((a, b) => b.price - a.price);
  return out;
}

// ---------- TVL ----------
async function tvl() {
  const out = {};
  for (const c of ["luna", "lunc"]) {
    try {
      const j = await getJson("https://api.llama.fi/v2/historicalChainTvl/" + CHAINS[c].llama);
      out[c] = j.map((p) => [p.date, Math.round(p.tvl)]);
    } catch (e) { warn("tvl", c, e.message); }
  }
  return out;
}

// ---------- governance (from the Terra Governance Tracker snapshots) ----------
async function governance() {
  const out = {};
  for (const c of ["luna", "lunc"]) {
    try {
      const j = await getJson("https://sidtheslothx42.github.io/terra-governance-tracker/data/" + c + ".json");
      const props = j.proposals || [];
      const now = Date.now();
      const counts = {};
      for (const p of props) counts[p.status] = (counts[p.status] || 0) + 1;
      const since = (days) => props.filter((p) => p.submit && now - Date.parse(p.submit) <= days * 86400e3).length;
      const recent = props.slice().sort((a, b) => b.id - a.id).slice(0, 5).map((p) => ({ id: p.id, title: p.title, status: p.status, voteEnd: p.voteEnd, type: (p.typeLabels || [])[0] || null }));
      const monthly = {};
      for (const p of props) { if (!p.submit) continue; const m = p.submit.slice(0, 7); monthly[m] = (monthly[m] || 0) + 1; }
      out[c] = { generatedAt: j.generatedAt, total: props.length, counts, active: props.filter((p) => p.status === "voting").length, last30d: since(30), last90d: since(90), last365d: since(365), recent, monthly };
    } catch (e) { warn("governance", c, e.message); }
  }
  return out;
}

// ---------- history ----------
async function llamaDaily(id) {
  const map = {};
  let start = Math.floor(Date.parse(SPLIT + "T00:00:00Z") / 1000) - DAY;
  const now = Math.floor(Date.now() / 1000);
  while (start < now) {
    const j = await getJson("https://coins.llama.fi/chart/coingecko:" + id + "?start=" + start + "&span=450&period=1d");
    const coin = j.coins && j.coins["coingecko:" + id];
    for (const p of (coin && coin.prices) || []) {
      // DefiLlama stamps daily points at ~23:59 UTC; shift by an hour so each point lands on its UTC day.
      const day = dayOf(p.timestamp + 3600);
      if (day < SPLIT) continue;
      if (!(day in map)) map[day] = p.price;
    }
    start += 450 * DAY;
    await sleep(400);
  }
  return map;
}

async function cgDaily365(id) {
  const j = await getJson("https://api.coingecko.com/api/v3/coins/" + id + "/market_chart?vs_currency=usd&days=365&interval=daily");
  const price = {}, mcap = {};
  j.prices.forEach(([t, p], i) => {
    const day = dayOf(Math.round(t / 1000));
    price[day] = p;
    if (j.market_caps[i]) mcap[day] = j.market_caps[i][1];
  });
  return { price, mcap };
}

async function buildHistory(prev) {
  const hist = prev && prev.daily ? prev : { daily: [], mcap365: [], supplyStake: { luna: [], lunc: [] } };
  const notes = [];
  let luna = {}, lunc = {};
  try {
    [luna, lunc] = await Promise.all([llamaDaily("terra-luna-2"), llamaDaily("terra-luna")]);
    notes.push("daily prices: CoinGecko series via DefiLlama coins API");
  } catch (e) { warn("llama history failed", e.message); }
  const cg = {};
  for (const [c, id] of [["luna", "terra-luna-2"], ["lunc", "terra-luna"]]) {
    try { cg[c] = await cgDaily365(id); } catch (e) { warn("cg 365", c, e.message); }
    await sleep(1500);
  }
  const byDay = {};
  for (const r of hist.daily) byDay[r[0]] = r;
  const days = new Set([...Object.keys(luna), ...Object.keys(lunc)]);
  for (const d of days) {
    const old = byDay[d] || [d, null, null];
    byDay[d] = [d, luna[d] ?? old[1], lunc[d] ?? old[2]];
  }
  // Recent days: CoinGecko's own daily points override (same source, fresher)
  if (cg.luna || cg.lunc) {
    const today = dayOf(Date.now() / 1000);
    const ds = new Set([...Object.keys((cg.luna || {}).price || {}), ...Object.keys((cg.lunc || {}).price || {})]);
    for (const d of ds) {
      if (d >= today) continue; // skip the partial current day
      const old = byDay[d] || [d, null, null];
      byDay[d] = [d, (cg.luna && cg.luna.price[d]) ?? old[1], (cg.lunc && cg.lunc.price[d]) ?? old[2]];
    }
  }
  hist.daily = Object.values(byDay).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((r) => [r[0], r[1] == null ? null : Number(r[1].toPrecision(7)), r[2] == null ? null : Number(r[2].toPrecision(7))]);
  if (cg.luna && cg.lunc) {
    const today = dayOf(Date.now() / 1000);
    const ds = [...new Set([...Object.keys(cg.luna.mcap), ...Object.keys(cg.lunc.mcap)])].filter((d) => d < today).sort();
    hist.mcap365 = ds.map((d) => [d, cg.luna.mcap[d] ? Math.round(cg.luna.mcap[d]) : null, cg.lunc.mcap[d] ? Math.round(cg.lunc.mcap[d]) : null, cg.luna.price[d] ?? null, cg.lunc.price[d] ?? null]);
  }
  hist.sources = {
    daily: "Daily USD prices from the CoinGecko series (terra-luna-2, terra-luna), served by the DefiLlama coins API for dates older than a year; the last 365 days are CoinGecko daily points.",
    mcap365: "CoinGecko daily market caps, last 365 days (public API limit)."
  };
  hist.updatedAt = iso(Date.now());
  return hist;
}

// ---------- supply & staking history ----------
async function archiveAt(chain, height) {
  for (const base of CHAINS[chain].archive) {
    try {
      const h = { "x-cosmos-block-height": String(height) };
      const pool = await getJson(base + "/cosmos/staking/v1beta1/pool", { headers: h, tries: 2 });
      const sup = await getJson(base + "/cosmos/bank/v1beta1/supply/by_denom?denom=uluna", { headers: h, tries: 2 });
      if (!pool.pool || !sup.amount) return null;
      return { bonded: Number(pool.pool.bonded_tokens) / 1e6, supply: Number(sup.amount.amount) / 1e6 };
    } catch (e) { return null; }
  }
  return null;
}
async function blockAt(chain, height) {
  for (const base of CHAINS[chain].archive) {
    try { const j = await getJson(base + "/cosmos/base/tendermint/v1beta1/blocks/" + height, { tries: 2 }); return { height, time: Date.parse(j.block.header.time) / 1000 }; } catch (e) {}
  }
  return null;
}

async function backfillLuna(hist) {
  const chain = "luna";
  const rows = hist.supplyStake.luna || [];
  const have = new Set(rows.map((r) => r[0]));
  let latest;
  try { latest = await getJson("https://terra-api.polkachu.com/cosmos/base/tendermint/v1beta1/blocks/latest"); } catch (e) { warn("archive latest", e.message); return; }
  const H = Number(latest.block.header.height);
  const T = Date.parse(latest.block.header.time) / 1000;
  // Estimate blocks per day from a block ~30 days back if available
  let bpd = 14400;
  const ref = await blockAt(chain, H - 400000);
  if (ref) bpd = Math.round(400000 / ((T - ref.time) / DAY));
  const today = Math.floor(T / DAY) * DAY;
  let added = 0, misses = 0;
  for (let day = today - 200 * DAY; day < today; day += DAY) {
    const d = dayOf(day);
    if (have.has(d)) continue;
    let h = Math.round(H - ((T - day) / DAY) * bpd);
    let bt = await blockAt(chain, h);
    if (!bt) { misses++; if (misses > 3 && added === 0) continue; continue; }
    // one correction step
    const adj = Math.round(((day - bt.time) / DAY) * bpd);
    if (Math.abs(adj) > 50) { h += adj; bt = (await blockAt(chain, h)) || bt; }
    const st = await archiveAt(chain, h);
    if (!st) continue;
    rows.push([d, st.supply, st.bonded, "archive"]);
    added++;
    await sleep(150);
  }
  rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  hist.supplyStake.luna = rows;
  log("luna archive backfill added", added, "blocks/day", bpd);
}

function recordDaily(hist, metrics, snap) {
  for (const c of ["luna", "lunc"]) {
    const rows = hist.supplyStake[c] || [];
    const map = new Map(rows.map((r) => [r[0], r]));
    // daily = first snapshot of each UTC day from metrics
    for (const m of metrics.points) {
      const s = m[c];
      if (!s || !s.supply) continue;
      const d = m.t.slice(0, 10);
      if (!map.has(d) || map.get(d)[3] !== "archive") map.set(d, [d, s.supply, s.bonded, "snapshot"]);
    }
    hist.supplyStake[c] = [...map.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }
}

async function main() {
  const nowIso = iso(Date.now());
  const prevSnap = readJson("snapshot.json", null);
  const [luna, lunc, px, ex, tv, gov] = await Promise.all([chainSnapshot("luna"), chainSnapshot("lunc"), prices(), exchanges(), tvl(), governance()]);
  const snap = { generatedAt: nowIso, chains: { luna, lunc }, prices: px, exchanges: ex, tvl: tv, governance: gov };
  // keep previous values for anything that failed this run
  if (prevSnap) {
    for (const c of ["luna", "lunc"]) if (!snap.chains[c].ok && prevSnap.chains && prevSnap.chains[c]) snap.chains[c] = Object.assign({}, prevSnap.chains[c], { staleFrom: prevSnap.generatedAt });
    if (!snap.prices && prevSnap.prices) snap.prices = Object.assign({}, prevSnap.prices, { staleFrom: prevSnap.generatedAt });
    for (const c of ["luna", "lunc"]) if (!(snap.tvl[c] && snap.tvl[c].length) && prevSnap.tvl && prevSnap.tvl[c]) snap.tvl[c] = prevSnap.tvl[c];
    for (const c of ["luna", "lunc"]) if (!snap.governance[c] && prevSnap.governance && prevSnap.governance[c]) snap.governance[c] = prevSnap.governance[c];
  }
  writeJson("snapshot.json", snap);

  const metrics = readJson("metrics.json", { points: [] });
  const point = { t: nowIso };
  for (const c of ["luna", "lunc"]) {
    const s = snap.chains[c];
    if (s && s.ok && !s.staleFrom) point[c] = { supply: s.supply, bonded: s.bonded, height: s.height };
  }
  if (px) point.px = { luna: px.luna.price, lunc: px.lunc.price };
  // one point per hour
  const hour = nowIso.slice(0, 13);
  metrics.points = metrics.points.filter((p) => p.t.slice(0, 13) !== hour);
  metrics.points.push(point);
  const cutoff = Date.now() - 400 * 86400e3;
  metrics.points = metrics.points.filter((p) => Date.parse(p.t) >= cutoff);
  writeJson("metrics.json", metrics);

  const hist = await buildHistory(readJson("history.json", null));
  hist.supplyStake = hist.supplyStake || { luna: [], lunc: [] };
  if ((hist.supplyStake.luna || []).filter((r) => r[3] === "archive").length < 30) await backfillLuna(hist);
  recordDaily(hist, metrics, snap);
  writeJson("history.json", hist);

  log("snapshot", nowIso, "luna ok", luna.ok, "lunc ok", lunc.ok, "prices", px && px.source, "exchanges", ex.luna.length, ex.lunc.length);
  log("history daily", hist.daily.length, hist.daily[0], hist.daily[hist.daily.length - 1], "mcap365", hist.mcap365.length, "supplyStake", hist.supplyStake.luna.length, hist.supplyStake.lunc.length);
  if (luna.errors.length) warn("luna", luna.errors);
  if (lunc.errors.length) warn("lunc", lunc.errors);
}
main().catch((e) => { console.error(e); process.exit(1); });
