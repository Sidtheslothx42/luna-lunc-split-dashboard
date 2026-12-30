// Data loading: static snapshots from the hourly Action, plus live chain and price reads from the browser.
// Read-only. Falls back to the snapshot when a live source fails.
(function (root) {
  "use strict";
  const CFG = root.SP_CONFIG;
  const S = {
    snapshot: null, history: null, metrics: null,
    chains: { luna: null, lunc: null },
    prices: null, live: { luna: false, lunc: false, prices: false },
    errors: [], loadedAt: null, snapshotAt: null
  };

  async function json(url, opts) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), (opts && opts.timeoutMs) || 15000);
    try {
      const r = await fetch(url, { signal: ctrl.signal, cache: "no-cache" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  async function loadStatic() {
    const [snap, hist, met, extra] = await Promise.all([
      json("data/snapshot.json").catch((e) => { S.errors.push("snapshot: " + e.message); return null; }),
      json("data/history.json").catch((e) => { S.errors.push("history: " + e.message); return null; }),
      json("data/metrics.json").catch(() => null),
      json("data/extra.json").catch((e) => { S.errors.push("extra: " + e.message); return null; })
    ]);
    S.snapshot = snap; S.history = hist; S.metrics = met; S.extra = extra;
    if (snap) {
      S.snapshotAt = snap.generatedAt;
      for (const c of ["luna", "lunc"]) if (!S.chains[c]) S.chains[c] = snap.chains[c];
      if (!S.prices) S.prices = snap.prices;
    }
  }

  async function liveChain(c) {
    const client = root.SP_LCD.client(c);
    const out = Object.assign({}, (S.snapshot && S.snapshot.chains[c]) || {});
    const errs = [];
    const q = async (path) => { try { return await client.get(path, { timeoutMs: 12000 }); } catch (e) { errs.push(path + ": " + e.message); return null; } };
    const [blk, sup, pool, infl, vals] = await Promise.all([
      q("/cosmos/base/tendermint/v1beta1/blocks/latest"),
      q("/cosmos/bank/v1beta1/supply/by_denom?denom=uluna"),
      q("/cosmos/staking/v1beta1/pool"),
      q("/cosmos/mint/v1beta1/inflation"),
      client.pages("/cosmos/staking/v1beta1/validators?status=BOND_STATUS_BONDED", "validators", 200).catch((e) => { errs.push("validators: " + e.message); return null; })
    ]);
    let tax = null;
    if (c === "lunc") tax = await q("/terra/tax/v1beta1/burn_tax_rate");
    if (!blk && !sup) return false;
    if (blk) { out.height = Number(blk.block.header.height); out.blockTime = blk.block.header.time; }
    if (sup) out.supply = Number(sup.amount.amount) / 1e6;
    if (pool) { out.bonded = Number(pool.pool.bonded_tokens) / 1e6; out.notBonded = Number(pool.pool.not_bonded_tokens) / 1e6; }
    if (infl) out.inflation = Number(infl.inflation);
    if (tax) out.burnTax = Number(tax.tax_rate);
    if (vals && vals.length) {
      const list = vals.map((v) => ({ moniker: v.description && v.description.moniker, tokens: Number(v.tokens) / 1e6, commission: Number(v.commission.commission_rates.rate) })).sort((a, b) => b.tokens - a.tokens);
      const total = list.reduce((s, v) => s + v.tokens, 0);
      out.activeValidators = list.length;
      out.topValidators = list.slice(0, 10).map((v, i) => ({ rank: i + 1, moniker: v.moniker, share: total ? v.tokens / total : null, commission: v.commission, tokens: v.tokens }));
      out.top1Share = total ? list[0].tokens / total : null;
      out.top10Share = total ? list.slice(0, 10).reduce((s, v) => s + v.tokens, 0) / total : null;
      let acc = 0, n = 0;
      for (const v of list) { acc += v.tokens; n++; if (acc > total / 3) break; }
      out.nakamoto = n;
      out.weightedCommission = total ? list.reduce((s, v) => s + v.tokens * v.commission, 0) / total : null;
    }
    if (out.supply && out.bonded != null) out.bondedRatio = out.bonded / out.supply;
    if (out.inflation != null && out.bondedRatio) out.stakingApr = (out.inflation * (1 - (out.communityTax || 0))) / out.bondedRatio;
    out.liveAt = new Date().toISOString();
    S.chains[c] = out;
    if (errs.length) S.errors.push(c + " partial: " + errs.join("; "));
    return true;
  }

  async function livePrices() {
    try {
      const j = await json("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=terra-luna-2,terra-luna,terrausd&price_change_percentage=1h,24h,7d,30d", { timeoutMs: 12000 });
      const map = (m) => m && ({
        price: m.current_price, change1h: m.price_change_percentage_1h_in_currency, change24h: m.price_change_percentage_24h,
        change7d: m.price_change_percentage_7d_in_currency, change30d: m.price_change_percentage_30d_in_currency,
        high24h: m.high_24h, low24h: m.low_24h, volume24h: m.total_volume, marketCap: m.market_cap, rank: m.market_cap_rank,
        fdv: m.fully_diluted_valuation, circulating: m.circulating_supply, totalSupply: m.total_supply, ath: m.ath, athDate: m.ath_date, updated: m.last_updated
      });
      const luna = map(j.find((m) => m.id === "terra-luna-2")), lunc = map(j.find((m) => m.id === "terra-luna")), ustc = map(j.find((m) => m.id === "terrausd"));
      if (luna && lunc) { S.prices = { source: "CoinGecko", luna, lunc, ustc, liveAt: new Date().toISOString() }; return true; }
    } catch (e) { S.errors.push("CoinGecko: " + e.message); }
    try {
      const map = (d) => { const q = d.quotes.USD; return { price: q.price, change1h: q.percent_change_1h, change24h: q.percent_change_24h, change7d: q.percent_change_7d, change30d: q.percent_change_30d, volume24h: q.volume_24h, marketCap: q.market_cap, rank: d.rank, totalSupply: d.total_supply, updated: d.last_updated }; };
      const [a, b] = await Promise.all([json("https://api.coinpaprika.com/v1/tickers/luna-terra-v2"), json("https://api.coinpaprika.com/v1/tickers/luna-terra")]);
      const prev = S.prices || {};
      S.prices = { source: "CoinPaprika", luna: Object.assign({}, prev.luna || {}, map(a)), lunc: Object.assign({}, prev.lunc || {}, map(b)), ustc: prev.ustc || null, liveAt: new Date().toISOString() };
      return true;
    } catch (e) { S.errors.push("CoinPaprika: " + e.message); }
    return false;
  }

  async function refreshLive() {
    S.errors = [];
    const [a, b, p] = await Promise.all([liveChain("luna").catch(() => false), liveChain("lunc").catch(() => false), livePrices()]);
    S.live = { luna: a, lunc: b, prices: p };
    S.loadedAt = new Date().toISOString();
    return S;
  }

  root.SP_DATA = { S, loadStatic, refreshLive };
})(typeof window !== "undefined" ? window : this);
