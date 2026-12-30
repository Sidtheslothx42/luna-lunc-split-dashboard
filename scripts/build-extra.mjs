// Builds data/extra.json for the split dashboard: head-to-head ecosystem metrics, split baseline,
// LUNC daily burns, chain activity (transactions per UTC day) and big-move inputs.
// Read-only public APIs. Run by the hourly GitHub Action after build-data.mjs.
import fs from "fs";

const root = new URL("../", import.meta.url);
const DATA = new URL("data/", root);
const DAY = 86400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const warn = (...a) => console.warn("WARN", ...a);
const iso = (d) => new Date(d).toISOString();
const dayOf = (sec) => new Date(sec * 1000).toISOString().slice(0, 10);

const CHAINS = {
  luna: { lcds: ["https://terra-rest.publicnode.com", "https://terra-lcd.publicnode.com", "https://terra2-api.meshrpc.com"], rpcs: ["https://terra2-rpc.meshrpc.com", "https://terra-rpc.polkachu.com"], llama: "Terra2", blocksPerDay: 14400 },
  lunc: { lcds: ["https://terra-classic-lcd.publicnode.com", "https://lcd.terra-classic.hexxagon.io"], rpcs: ["https://terra-classic-rpc.publicnode.com", "https://rpc.terra-classic.hexxagon.io"], llama: "Terra", blocksPerDay: 14400 }
};

async function getJson(url, opts = {}) {
  const tries = opts.tries || 3;
  let last;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), opts.timeoutMs || 30000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json", "User-Agent": "luna-lunc-split-dashboard" } });
      if (!res.ok) { const e = new Error("HTTP " + res.status + " " + url); e.status = res.status; throw e; }
      return JSON.parse(await res.text());
    } catch (e) {
      last = e;
      if (e.status && e.status < 500 && e.status !== 429 && e.status !== 404 && e.status !== 501) break;
      await sleep(900 * (i + 1));
    } finally { clearTimeout(t); }
  }
  throw last;
}
async function fromAny(bases, path) {
  let last;
  for (const b of bases) { try { return await getJson(b + path, { tries: 2 }); } catch (e) { last = e; } }
  throw last;
}
const lcd = (c, p) => fromAny(CHAINS[c].lcds, p);
const rpc = (c, p) => fromAny(CHAINS[c].rpcs, p);
const readJson = (n, fb) => { try { return JSON.parse(fs.readFileSync(new URL(n, DATA), "utf8")); } catch (e) { return fb; } };
const writeJson = (n, v) => fs.writeFileSync(new URL(n, DATA), JSON.stringify(v));

// ---------- split baseline ----------
// First CoinGecko price recorded for terra-luna-2 (DefiLlama prices/first), and LUNC at the same moment.
async function splitBaseline(prev) {
  if (prev && prev.luna && prev.lunc) return prev;
  const first = await getJson("https://coins.llama.fi/prices/first/coingecko:terra-luna-2");
  const f = first.coins["coingecko:terra-luna-2"];
  const at = await getJson("https://coins.llama.fi/prices/historical/" + f.timestamp + "/coingecko:terra-luna,coingecko:terra-luna-2");
  const lunc = at.coins["coingecko:terra-luna"];
  return {
    timestamp: f.timestamp, time: iso(f.timestamp * 1000), luna: f.price, lunc: lunc.price, luncTimestamp: lunc.timestamp,
    source: "CoinGecko prices via DefiLlama coins API: first recorded terra-luna-2 price, terra-luna price at the same time"
  };
}

// ---------- community pool ----------
const STABLE_NATIVE = { uusd: "USTC", ukrw: "KRW", umnt: "MNT", uidr: "IDR", ueur: "EUR", ucny: "CNY", ujpy: "JPY", ugbp: "GBP", uinr: "INR", ucad: "CAD", uchf: "CHF", uaud: "AUD", usgd: "SGD", uthb: "THB", usdr: "SDR", usek: "SEK", unok: "NOK", udkk: "DKK", uhkd: "HKD", umyr: "MYR", uphp: "PHP", utwd: "TWD" };
const BASE_MAP = {
  uluna: null, // chain native, handled separately
  uusdc: { cg: "usd-coin", sym: "USDC", dec: 6 },
  "erc20/tether/usdt": { cg: "tether", sym: "USDT", dec: 6 },
  uusdt: { cg: "tether", sym: "USDT", dec: 6 },
  uatom: { cg: "cosmos", sym: "ATOM", dec: 6 },
  uosmo: { cg: "osmosis", sym: "OSMO", dec: 6 },
  uscrt: { cg: "secret", sym: "SCRT", dec: 6 },
  uusd: { cg: "terrausd", sym: "USTC", dec: 6 },
  "wbnb-wei": { cg: "binancecoin", sym: "BNB", dec: 18 },
  "gravity0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": { cg: "usd-coin", sym: "USDC", dec: 6 },
  "0x45804880de22913dafe09f4980848ece6ecbaf78": { cg: "pax-gold", sym: "PAXG", dec: 18 }
};

async function resolveBase(chain, denom) {
  if (!denom.startsWith("ibc/")) return denom;
  const h = denom.slice(4);
  try { const j = await lcd(chain, "/ibc/apps/transfer/v1/denom_traces/" + h); return j.denom_trace.base_denom; } catch (e) {}
  try { const j = await lcd(chain, "/ibc/apps/transfer/v1/denoms/" + h); return j.denom.base; } catch (e) {}
  return null;
}

async function communityPool(chain, prices, oracle, prevRows) {
  const pool = (await lcd(chain, "/cosmos/distribution/v1beta1/community_pool")).pool || [];
  const prevMap = new Map((prevRows || []).map((r) => [r.denom, r.base]));
  const rows = [];
  for (const c of pool) {
    const amount = Number(c.amount);
    let base = c.denom.startsWith("ibc/") ? (prevMap.get(c.denom) || await resolveBase(chain, c.denom)) : c.denom;
    let sym = base || c.denom.slice(0, 12), dec = 6, usd = null, priceSrc = null;
    if (base === "uusd") {
      sym = "USTC";
      usd = prices.terrausd ?? null; priceSrc = "CoinGecko";
    } else if (base === "uluna") {
      sym = chain === "luna" ? "LUNA" : "LUNC";
      usd = prices[chain]; priceSrc = "CoinGecko";
    } else if (base && STABLE_NATIVE[base] && chain === "lunc" && oracle && oracle[base] > 0) {
      // Classic oracle rates are foreign units per 1 LUNC... oracle[denom] is the price of 1 unit of denom in LUNC? See note below.
      sym = STABLE_NATIVE[base];
      usd = oracle.uusd / oracle[base]; priceSrc = "Classic oracle × LUNC price";
    } else if (base && BASE_MAP[base.toLowerCase()]) {
      const m = BASE_MAP[base.toLowerCase()];
      sym = m.sym; dec = m.dec;
      if (prices[m.cg] != null) { usd = prices[m.cg]; priceSrc = "DefiLlama/CoinGecko"; }
    } else if (base && base.startsWith("factory/")) {
      sym = base.split("/").pop();
    }
    const qty = amount / Math.pow(10, dec);
    rows.push({ denom: c.denom, base, sym, qty, price: usd, value: usd != null ? qty * usd : null, priceSrc });
  }
  rows.sort((a, b) => (b.value || 0) - (a.value || 0) || b.qty - a.qty);
  const total = rows.reduce((s, r) => s + (r.value || 0), 0);
  const priced = rows.filter((r) => r.value != null).length;
  return { total, priced, count: rows.length, rows: rows.map((r) => ({ sym: r.sym, denom: r.denom, qty: Number(r.qty.toPrecision(8)), value: r.value == null ? null : Number(r.value.toFixed(2)) })) };
}

async function llamaPrices() {
  const ids = ["cosmos", "osmosis", "binancecoin", "usd-coin", "tether", "terrausd", "secret", "pax-gold", "terra-luna", "terra-luna-2"];
  const j = await getJson("https://coins.llama.fi/prices/current/" + ids.map((i) => "coingecko:" + i).join(","));
  const out = {};
  for (const [k, v] of Object.entries(j.coins || {})) out[k.replace("coingecko:", "")] = v.price;
  out.luna = out["terra-luna-2"]; out.lunc = out["terra-luna"];
  return out;
}

// ---------- DeFi: TVL, protocols, DEX volume, stablecoins ----------
async function defi(chain) {
  const name = CHAINS[chain].llama;
  const out = {};
  try {
    const tvl = await getJson("https://api.llama.fi/v2/historicalChainTvl/" + name);
    out.tvl = tvl.length ? tvl[tvl.length - 1].tvl : null;
    const ago = (d) => { const t = tvl[tvl.length - 1].date - d * DAY; const p = [...tvl].reverse().find((x) => x.date <= t); return p ? p.tvl : null; };
    out.tvl30dAgo = ago(30); out.tvl90dAgo = ago(90);
    out.tvlSeries = tvl.slice(-365).map((p) => [p.date, Math.round(p.tvl)]);
  } catch (e) { warn("tvl", chain, e.message); }
  try {
    const ps = await getJson("https://api.llama.fi/protocols", { timeoutMs: 60000 });
    const list = ps.filter((p) => (p.chains || []).includes(name) && p.category !== "CEX" && p.category !== "Chain")
      .map((p) => ({ name: p.name, category: p.category, tvl: (p.chainTvls || {})[name] || 0 }))
      .filter((p) => p.tvl > 1000).sort((a, b) => b.tvl - a.tvl);
    out.protocols = list.slice(0, 8).map((p) => ({ name: p.name, category: p.category, tvl: Math.round(p.tvl) }));
    out.protocolCount = list.length;
  } catch (e) { warn("protocols", chain, e.message); }
  try {
    const d = await getJson("https://api.llama.fi/overview/dexs/" + name + "?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true");
    out.dex = { total24h: d.total24h ?? null, total7d: d.total7d ?? null, total30d: d.total30d ?? null, change1d: d.change_1d ?? null, protocols: (d.protocols || []).map((p) => p.name).slice(0, 8), chart: (d.totalDataChart || []).slice(-180).map((p) => [p[0], Math.round(p[1])]) };
  } catch (e) { warn("dex", chain, e.message); }
  try {
    const s = await getJson("https://stablecoins.llama.fi/stablecoinchains");
    const row = s.find((x) => x.name === name);
    out.stablecoins = row ? Object.values(row.totalCirculatingUSD || {}).reduce((a, b) => a + b, 0) : null;
  } catch (e) { warn("stables", chain, e.message); }
  return out;
}

// ---------- LUNC burns ----------
async function burns() {
  const j = await getJson("https://sidtheslothx42.github.io/terra-classic-dashboard/data/burns-daily.json");
  return { source: "Terra Classic dashboard daily burns (columbus-5 tx index, transfers to the burn module)", generatedAt: j.generatedAt, days: (j.days || []).map((d) => ({ d: d.d, lunc: (d.taxLunc || 0) + (d.directLunc || 0), taxLunc: d.taxLunc || 0, directLunc: d.directLunc || 0, n: d.n })) };
}

// ---------- activity: transactions per UTC day ----------
async function blockTime(chain, h) {
  try {
    const j = await rpc(chain, "/block?height=" + h);
    if (j && j.block) return Date.parse(j.block.header.time) / 1000;
  } catch (e) {}
  const j = await lcd(chain, "/cosmos/base/tendermint/v1beta1/blocks/" + h);
  return Date.parse(j.block.header.time) / 1000;
}
async function heightAtOrBefore(chain, target, latestH, latestT, bpd) {
  let h = Math.round(latestH - ((latestT - target) / DAY) * bpd);
  for (let i = 0; i < 6; i++) {
    h = Math.max(1, Math.min(latestH, h));
    const t = await blockTime(chain, h);
    const t2 = h < latestH ? await blockTime(chain, h + 1) : t + 1;
    if (t <= target && t2 > target) return h;
    const bt = Math.max(1, (t2 - t));
    h = h + Math.round((target - t) / bt);
  }
  return h;
}
async function blockchainMetas(chain, a, b) {
  let last;
  for (const base of CHAINS[chain].rpcs) {
    for (let t = 0; t < 3; t++) {
      try {
        const j = await getJson(base + "/blockchain?minHeight=" + a + "&maxHeight=" + b, { tries: 1 });
        const metas = j && j.result && j.result.block_metas;
        if (metas && metas.length) return metas;
        last = new Error("empty block_metas from " + base);
      } catch (e) { last = e; }
      await sleep(700 * (t + 1));
    }
  }
  throw last;
}
async function txsInRange(chain, from, to) { // inclusive heights
  let total = 0;
  for (let a = from; a <= to; a += 20) {
    const b = Math.min(to, a + 19);
    const metas = await blockchainMetas(chain, a, b);
    const got = new Set(metas.map((m) => Number(m.header.height)));
    for (let h = a; h <= b; h++) if (!got.has(h)) throw new Error("missing block meta " + h);
    for (const m of metas) total += Number(m.num_txs || 0);
  }
  return total;
}
async function activity(chain, prev) {
  const out = prev && prev.days ? prev : { days: [] };
  out.days = out.days.filter((d) => d.txs > 0);
  if (out.last24h && !(out.last24h.txs > 0)) out.last24h = null;
  const lb = await lcd(chain, "/cosmos/base/tendermint/v1beta1/blocks/latest");
  const st = { sync_info: { latest_block_height: lb.block.header.height, latest_block_time: lb.block.header.time }, earliest: null };
  let earliest = 1;
  try { const s2 = await rpc(chain, "/status"); earliest = Number(s2.sync_info.earliest_block_height) || 1; } catch (e) {}
  const latestH = Number(st.sync_info.latest_block_height);
  const latestT = Date.parse(st.sync_info.latest_block_time) / 1000;
  const have = new Map(out.days.map((d) => [d.d, d]));
  const today0 = Math.floor(latestT / DAY) * DAY;
  // last 24h
  const h24 = await heightAtOrBefore(chain, latestT - DAY, latestH, latestT, CHAINS[chain].blocksPerDay);
  out.last24h = { txs: await txsInRange(chain, h24 + 1, latestH), blocks: latestH - h24, from: iso((latestT - DAY) * 1000), to: iso(latestT * 1000) };
  // full UTC days, backfill up to 30 days, only missing days
  const start = Date.now();
  for (let k = 1; k <= 30; k++) {
    const dayStart = today0 - k * DAY;
    const d = dayOf(dayStart);
    if (have.has(d)) continue;
    if (Date.now() - start > 240000) { warn("activity budget reached", chain); break; }
    const hStart = await heightAtOrBefore(chain, dayStart, latestH, latestT, CHAINS[chain].blocksPerDay); // last block before day
    const hEnd = await heightAtOrBefore(chain, dayStart + DAY, latestH, latestT, CHAINS[chain].blocksPerDay);
    if (hStart + 1 < earliest) break;
    const txs = await txsInRange(chain, hStart + 1, hEnd);
    have.set(d, { d, txs, blocks: hEnd - hStart });
  }
  out.days = [...have.values()].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-120);
  out.updatedAt = iso(Date.now());
  return out;
}


// LUNA daily activity from the Terra dashboard (full-day tx counts and active accounts), merged into our own scan.
async function lunaActivityFromDashboard(act) {
  const j = await getJson("https://sidtheslothx42.github.io/terra-luna-dashboard/data/activity.json");
  const have = new Map((act.days || []).map((d) => [d.d, d]));
  const today = new Date().toISOString().slice(0, 10);
  for (const [d, v] of Object.entries(j.days || {})) {
    if (d >= today || !(v.txs > 0)) continue;
    if (v.blocks && v.blocks < 12000) continue; // partial day
    have.set(d, { d, txs: v.txs, blocks: v.blocks, activeAccounts: v.activeAccounts ?? null, failed: v.failed ?? null, src: "terra-luna-dashboard" });
  }
  act.days = [...have.values()].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-120);
  act.dashboardAt = j.generatedAt || null;
  return act;
}

async function main() {
  const prev = readJson("extra.json", {});
  const snap = readJson("snapshot.json", {});
  const out = { generatedAt: iso(Date.now()) };
  try { out.split = await splitBaseline(prev.split); } catch (e) { warn("split", e.message); out.split = prev.split || null; }
  let prices = {};
  try { prices = await llamaPrices(); } catch (e) { warn("llama prices", e.message); }
  if (snap.prices) { prices.luna = snap.prices.luna.price; prices.lunc = snap.prices.lunc.price; if (snap.prices.ustc) prices.terrausd = snap.prices.ustc.price; }
  const oracle = {};
  try { const ox = await lcd("lunc", "/terra/oracle/v1beta1/denoms/exchange_rates"); for (const r of ox.exchange_rates || []) oracle[r.denom] = Number(r.amount); } catch (e) { warn("oracle", e.message); }
  out.communityPool = {};
  for (const c of ["luna", "lunc"]) {
    try { out.communityPool[c] = await communityPool(c, prices, oracle, prev.communityPool && prev.communityPool[c] && prev.communityPool[c].rows); }
    catch (e) { warn("pool", c, e.message); out.communityPool[c] = prev.communityPool ? prev.communityPool[c] : null; }
  }
  out.defi = {};
  for (const c of ["luna", "lunc"]) out.defi[c] = await defi(c);
  try { out.burns = await burns(); } catch (e) { warn("burns", e.message); out.burns = prev.burns || null; }
  out.activity = {};
  for (const c of ["luna", "lunc"]) {
    try { out.activity[c] = await activity(c, prev.activity && prev.activity[c]); }
    catch (e) { warn("activity", c, e.message); out.activity[c] = prev.activity ? prev.activity[c] : null; }
  }
  if (out.activity.luna) {
    try { out.activity.luna = await lunaActivityFromDashboard(out.activity.luna); } catch (e) { warn("luna dashboard activity", e.message); }
  }
  writeJson("extra.json", out);
  log("extra", out.generatedAt, "split", out.split && out.split.time, out.split && out.split.luna, out.split && out.split.lunc);
  for (const c of ["luna", "lunc"]) {
    const p = out.communityPool[c];
    log(c, "pool $", p && Math.round(p.total), p && p.priced + "/" + p.count, "tvl", out.defi[c].tvl, "dex24h", out.defi[c].dex && out.defi[c].dex.total24h, "stables", out.defi[c].stablecoins, "tx24h", out.activity[c] && out.activity[c].last24h && out.activity[c].last24h.txs, "days", out.activity[c] && out.activity[c].days.length);
  }
  log("burns days", out.burns && out.burns.days.length);
}
main().catch((e) => { console.error(e); process.exit(1); });
