// Iteration 2 + head-to-head: since-split scoreboard, relative strength, supply race and real yield,
// head-to-head ecosystem comparison with "who leads", big-move feed. Times in UTC.
(function (root) {
  "use strict";
  const F = root.SP_FMT;
  const C = root.SP_CHARTS;
  const esc = F.esc;
  const COL = { luna: "#f2c14e", lunc: "#4f8cff" };
  const NAME = { luna: "LUNA", lunc: "LUNC" };
  const LINKS = {
    luna: "https://sidtheslothx42.github.io/terra-luna-dashboard/",
    lunc: "https://sidtheslothx42.github.io/terra-classic-dashboard/"
  };
  const ui = { rs: { log: "true" }, race: { days: "all" } };

  const S = () => root.SP_DATA.S;
  const X = () => S().extra || {};
  const chain = (c) => S().chains[c] || {};
  const px = (c) => (S().prices && S().prices[c]) || {};
  const daily = () => (S().history && S().history.daily) || [];
  const dayMs = (d) => C.dayMs(d);

  function chip(c) { return '<span class="cchip ' + c + '"><i class="dot ' + c + '"></i>' + NAME[c] + "</span>"; }
  function card(title, body, right, cls) { return '<div class="card ' + (cls || "") + '"><h3>' + title + (right ? '<span class="right">' + right + "</span>" : "") + "</h3>" + body + "</div>"; }
  function seg(name, options, current) { return '<div class="seg" data-seg="' + name + '">' + options.map((o) => '<button type="button" data-val="' + o[0] + '" class="' + (String(current) === String(o[0]) ? "on" : "") + '">' + o[1] + "</button>").join("") + "</div>"; }
  function pctPts(v, d) {
    if (v == null || !isFinite(v)) return '<span class="muted">—</span>';
    const cls = v > 0.05 ? "up" : v < -0.05 ? "down" : "flat";
    return '<span class="' + cls + '">' + (v > 0 ? "+" : "") + v.toFixed(d == null ? 2 : d) + "%</span>";
  }
  function pctFrac(v, d) { return v == null || !isFinite(v) ? "—" : (v * 100).toFixed(d == null ? 1 : d) + "%"; }
  function usd(v, d) { if (v == null || !isFinite(v)) return "—"; return "$" + (v >= 1000 ? C.compact(v) : v.toFixed(d == null ? 2 : d)); }
  function big(v) { return C.compact(v); }
  function price(v) { return C.priceFmt(v); }
  function dateLabel(d) { return F.utc(typeof d === "number" ? new Date(d).toISOString() : (d.length === 10 ? d + "T00:00:00Z" : d), { dateOnly: true }); }
  function detailLinks(lunaTab, luncTab) {
    return '<div class="detail-links"><a href="' + LINKS.luna + (lunaTab ? "#" + lunaTab : "") + '">LUNA dashboard ↗</a><a href="' + LINKS.lunc + (luncTab ? "#" + luncTab : "") + '">Classic dashboard ↗</a></div>';
  }

  // ---------- since the split ----------
  function splitBase() {
    const sp = X().split;
    if (sp && sp.luna > 0 && sp.lunc > 0) return sp;
    return null;
  }
  function sinceSplit() {
    const sp = splitBase();
    if (!sp) return null;
    const out = { sp, luna: {}, lunc: {} };
    for (const c of ["luna", "lunc"]) {
      const p0 = sp[c], p1 = px(c).price;
      const rows = daily().filter((r) => r[c === "luna" ? 1 : 2] > 0);
      const i = c === "luna" ? 1 : 2;
      let hi = null, lo = null;
      for (const r of rows) { if (!hi || r[i] > hi[i]) hi = r; if (!lo || r[i] < lo[i]) lo = r; }
      // include the baseline itself
      if (!hi || p0 > hi[i]) hi = [sp.time.slice(0, 10), c === "luna" ? p0 : null, c === "lunc" ? p0 : null];
      out[c] = { p0, p1, tokens: 1000 / p0, now: p1 ? (1000 / p0) * p1 : null, change: p1 ? (p1 / p0 - 1) * 100 : null, hi: { d: hi[0], v: hi[i] }, lo: lo ? { d: lo[0], v: lo[i] } : null };
    }
    const r0 = sp.luna / sp.lunc, r1 = px("luna").price && px("lunc").price ? px("luna").price / px("lunc").price : null;
    out.ratio0 = r0; out.ratio1 = r1; out.rs = r1 ? (r1 / r0) * 100 : null;
    return out;
  }

  function scoreboard() {
    const ss = sinceSplit();
    if (!ss) return card("Since the split", '<div class="muted">Split baseline unavailable.</div>');
    const side = (c) => {
      const x = ss[c];
      const w = x.now != null ? Math.max(1, Math.min(100, (x.now / 1000) * 100)) : 0;
      return '<div class="sb-col ' + c + '"><div class="sb-col-head">' + chip(c) + '<span class="muted small">bought ' + F.num(x.tokens, x.tokens < 1000 ? 2 : 0) + " " + NAME[c] + " at " + price(x.p0) + "</span></div>" +
        '<div class="sb-now">' + usd(x.now) + '</div><div class="sb-chg">' + pctPts(x.change) + ' <span class="muted small">vs $1,000</span></div>' +
        '<div class="sb-meter"><i class="' + c + '" style="width:' + w.toFixed(1) + '%"></i></div>' +
        '<div class="sb-hilo"><span>High <b>' + price(x.hi.v) + '</b> <span class="muted">' + dateLabel(x.hi.d) + '</span></span><span>Low <b>' + price(x.lo.v) + '</b> <span class="muted">' + dateLabel(x.lo.d) + "</span></span></div></div>";
    };
    const lead = ss.luna.now != null && ss.lunc.now != null ? (ss.luna.now >= ss.lunc.now ? "luna" : "lunc") : null;
    return card("Since the split · $1,000 scoreboard",
      '<div class="sb-grid">' + side("lunc") + '<div class="sb-vs"><div class="sb-rs-l muted">Relative strength</div><div class="sb-rs">' + (ss.rs != null ? ss.rs.toFixed(2) : "—") + '</div><div class="muted small">LUNA/LUNC, split = 100</div>' + (lead ? '<div class="lead-pill ' + lead + '">' + NAME[lead] + " held value better</div>" : "") + "</div>" + side("luna") + "</div>" +
      '<div class="muted small mt-s">Baseline: first CoinGecko price for LUNA (terra-luna-2), ' + F.utc(ss.sp.time) + ", LUNA " + price(ss.sp.luna) + "; LUNC " + price(ss.sp.lunc) + " at the same moment. Launch-day prices were very volatile. High/low are daily closes since the split. Spot value only; the chains do not redeem each other.</div>",
      "28 May 2022 → now");
  }

  function rsSeries() {
    const sp = splitBase();
    if (!sp) return [];
    const r0 = sp.luna / sp.lunc;
    const pts = [{ x: sp.timestamp * 1000, y: 100 }];
    for (const r of daily()) if (r[1] > 0 && r[2] > 0 && dayMs(r[0]) > sp.timestamp * 1000) pts.push({ x: dayMs(r[0]), y: ((r[1] / r[2]) / r0) * 100 });
    const p1 = px("luna").price, p2 = px("lunc").price;
    if (p1 && p2) pts.push({ x: Date.now(), y: ((p1 / p2) / r0) * 100 });
    return pts;
  }

  // ---------- supply race and real yield ----------
  function luncSupplySeries() {
    const b = X().burns;
    const cur = chain("lunc").supply;
    if (!b || !b.days || !cur) return [];
    const days = b.days.slice().sort((a, z) => (a.d < z.d ? -1 : 1));
    // supply at end of day d = current supply + burns after day d (LUNC has no minting)
    const out = [];
    let after = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      out.unshift({ d: days[i].d, v: cur + after, burned: days[i].lunc });
      after += days[i].lunc || 0;
    }
    return out;
  }
  function lunaSupplySeries() {
    const ss = (S().history && S().history.supplyStake && S().history.supplyStake.luna) || [];
    return ss.filter((r) => r[1] > 0).map((r) => ({ d: r[0], v: r[1] }));
  }
  function annualised(series) {
    if (series.length < 2) return null;
    const a = series[0], b = series[series.length - 1];
    const days = (dayMs(b.d) - dayMs(a.d)) / 86400e3;
    if (days < 7) return null;
    return { pct: (Math.pow(b.v / a.v, 365 / days) - 1) * 100, days: Math.round(days), from: a.d, to: b.d, change: (b.v / a.v - 1) * 100 };
  }
  function realYield() {
    const L = chain("luna"), K = chain("lunc");
    const la = annualised(lunaSupplySeries());
    const ls = luncSupplySeries();
    const ka = annualised(ls);
    // LUNC estimated staking APR: oracle pool receives 10% of the burn tax (burn_tax_split 20% × (1 − community_tax 50%)),
    // and 80% of the tax is burned, so oracle rewards ≈ 12.5% of tax burns. Gas fees are not included.
    const b = X().burns;
    let kApr = null, kBurnDaily = null;
    if (b && b.days) {
      const today = new Date().toISOString().slice(0, 10);
      const full = b.days.filter((d) => d.d < today).slice(-30);
      if (full.length >= 7) {
        kBurnDaily = full.reduce((s, d) => s + (d.taxLunc || 0), 0) / full.length;
        const split = K.burnTaxSplit != null ? K.burnTaxSplit : 0.2;
        const ct = K.communityTax != null ? K.communityTax : 0.5;
        const os = K.oracleSplit != null ? K.oracleSplit : 1;
        const burnShare = 1 - split * ct - split * (1 - ct) * os;
        const oracleShare = split * (1 - ct) * os;
        if (burnShare > 0 && K.bonded) kApr = ((kBurnDaily / burnShare) * oracleShare * 365) / K.bonded;
      }
    }
    return {
      luna: { apr: L.stakingApr, supply: la, real: L.stakingApr != null && la ? L.stakingApr * 100 - la.pct : null },
      lunc: { apr: kApr, supply: ka, real: kApr != null && ka ? kApr * 100 - ka.pct : null, burnDaily: kBurnDaily }
    };
  }

  function supplyRace() {
    const ry = realYield();
    const side = (c) => {
      const x = ry[c];
      const sup = x.supply;
      return '<div class="ry-col ' + c + '"><div>' + chip(c) + "</div>" +
        '<div class="ry-row"><span class="muted">Staking APR' + (c === "lunc" ? ' <span class="est">estimate</span>' : "") + "</span><b>" + (x.apr == null ? "—" : pctFrac(x.apr, 2)) + "</b></div>" +
        '<div class="ry-row"><span class="muted">Net supply change / yr</span><b class="' + (sup && sup.pct < 0 ? "good" : sup && sup.pct > 0 ? "warn" : "") + '">' + (sup ? (sup.pct > 0 ? "+" : "") + sup.pct.toFixed(2) + "%" : "—") + "</b></div>" +
        '<div class="ry-row big"><span class="muted">Real yield <span class="est">estimate</span></span><b>' + (x.real == null ? "—" : (x.real > 0 ? "+" : "") + x.real.toFixed(2) + "%") + "</b></div>" +
        '<div class="muted small">' + (sup ? "Supply " + (sup.change > 0 ? "+" : "") + sup.change.toFixed(2) + "% over " + sup.days + " days (" + dateLabel(sup.from) + " → " + dateLabel(sup.to) + "), annualised" : "") + "</div></div>";
    };
    const maxAbs = Math.max(Math.abs(ry.luna.real || 0), Math.abs(ry.lunc.real || 0), 1);
    return card("Supply race &amp; real yield",
      '<div class="chart-box"><canvas id="raceChart"></canvas></div><div class="muted small">Total supply indexed to 100 at the first common date. LUNA from archive state; LUNC reconstructed from daily burns (current supply + later burns).</div>' +
      '<div class="ry-grid mt-s">' + side("lunc") + side("luna") + "</div>" +
      '<div class="ry-bars mt-s">' + ["lunc", "luna"].map((c) => { const v = ry[c].real; const w = v == null ? 0 : Math.min(100, Math.abs(v) / maxAbs * 100); return '<div class="ry-bar-row"><span>' + chip(c) + '</span><div class="apr-bar"><i class="' + c + '" style="width:' + w.toFixed(1) + '%"></i></div><b>' + (v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2) + "%") + "</b></div>"; }).join("") + "</div>" +
      '<div class="muted small mt-s">Real yield = staking APR − annualised net supply change. LUNA APR = inflation ÷ staked share. LUNC has no inflation; its staking APR is estimated from the oracle-reward share of the burn tax (about 12.5% of tax, last 30 full days), excluding gas fees. Burns shrink LUNC supply, which raises real yield. Before validator commission.</div>',
      "estimate");
  }

  // ---------- head to head ----------
  function mirrorRow(label, lv, rv, fmt, opts) {
    opts = opts || {};
    let lp, rp;
    if (lv == null && rv == null) { lp = 0; rp = 0; }
    else if (opts.share) { const t = Math.abs(lv || 0) + Math.abs(rv || 0) || 1; lp = (Math.abs(lv || 0) / t) * 100; rp = (Math.abs(rv || 0) / t) * 100; }
    else { const m = Math.max(Math.abs(lv || 0), Math.abs(rv || 0)) || 1; lp = (Math.abs(lv || 0) / m) * 100; rp = (Math.abs(rv || 0) / m) * 100; }
    return '<div class="mrow"><div class="m-val lunc">' + (rv == null ? "—" : fmt(rv)) + '</div><div class="m-bar r"><i style="width:' + rp.toFixed(1) + '%"></i></div>' +
      '<div class="m-label">' + label + '</div><div class="m-bar l"><i style="width:' + lp.toFixed(1) + '%"></i></div><div class="m-val luna">' + (lv == null ? "—" : fmt(lv)) + "</div></div>";
  }

  function h2hMetrics() {
    const x = X();
    const L = chain("luna"), K = chain("lunc");
    const dl = x.defi && x.defi.luna || {}, dk = x.defi && x.defi.lunc || {};
    const pl = x.communityPool && x.communityPool.luna, pk = x.communityPool && x.communityPool.lunc;
    const al = x.activity && x.activity.luna, ak = x.activity && x.activity.lunc;
    const tvlChg = (d) => (d.tvl != null && d.tvl30dAgo ? (d.tvl / d.tvl30dAgo - 1) * 100 : null);
    const rows = [
      { key: "mcap", label: "Market cap", l: px("luna").marketCap, k: px("lunc").marketCap, fmt: usd, better: "high", group: "Market" },
      { key: "vol", label: "24h volume", l: px("luna").volume24h, k: px("lunc").volume24h, fmt: usd, better: "high", group: "Market", share: true },
      { key: "pool", label: "Community pool (USD)", l: pl && pl.total, k: pk && pk.total, fmt: usd, better: "high", group: "Treasury" },
      { key: "tvl", label: "DeFi TVL", l: dl.tvl, k: dk.tvl, fmt: usd, better: "high", group: "DeFi" },
      { key: "tvl30", label: "TVL 30d change", l: tvlChg(dl), k: tvlChg(dk), fmt: (v) => (v > 0 ? "+" : "") + v.toFixed(1) + "%", better: "high", group: "DeFi", raw: true },
      { key: "dex", label: "DEX volume 24h", l: dl.dex && dl.dex.total24h, k: dk.dex && dk.dex.total24h, fmt: usd, better: "high", group: "DeFi" },
      { key: "dex30", label: "DEX volume 30d", l: dl.dex && dl.dex.total30d, k: dk.dex && dk.dex.total30d, fmt: usd, better: "high", group: "DeFi" },
      { key: "protos", label: "DeFi protocols", l: dl.protocolCount, k: dk.protocolCount, fmt: (v) => String(v), better: "high", group: "DeFi" },
      { key: "tx", label: "Transactions 24h", l: al && al.last24h && al.last24h.txs, k: ak && ak.last24h && ak.last24h.txs, fmt: (v) => F.num(v), better: "high", group: "Activity" },
      { key: "txb", label: "Tx per block", l: al && al.last24h ? al.last24h.txs / al.last24h.blocks : null, k: ak && ak.last24h ? ak.last24h.txs / ak.last24h.blocks : null, fmt: (v) => v.toFixed(2), better: "high", group: "Activity" },
      { key: "vals", label: "Active validators", l: L.activeValidators, k: K.activeValidators, fmt: (v) => String(v), better: "high", group: "Security" },
      { key: "nak", label: "Nakamoto coefficient", l: L.nakamoto, k: K.nakamoto, fmt: (v) => String(v), better: "high", group: "Security" },
      { key: "top10", label: "Top 10 stake share", l: L.top10Share, k: K.top10Share, fmt: (v) => pctFrac(v), better: "low", group: "Security" },
      { key: "stake", label: "Staking ratio", l: L.bondedRatio, k: K.bondedRatio, fmt: (v) => pctFrac(v), better: "high", group: "Security" },
      { key: "ibc", label: "Open IBC channels", l: L.ibcOpen, k: K.ibcOpen, fmt: (v) => String(v), better: "high", group: "Activity" }
    ];
    for (const r of rows) {
      if (r.l == null || r.k == null || !isFinite(r.l) || !isFinite(r.k)) r.lead = null;
      else if (r.l === r.k) r.lead = "tie";
      else r.lead = (r.better === "low" ? r.l < r.k : r.l > r.k) ? "luna" : "lunc";
    }
    return rows;
  }

  function whoLeads(rows) {
    const score = { luna: 0, lunc: 0 };
    rows.forEach((r) => { if (r.lead === "luna" || r.lead === "lunc") score[r.lead]++; });
    const total = score.luna + score.lunc || 1;
    return '<div class="wl"><div class="wl-side lunc"><span class="wl-n">' + score.lunc + "</span>" + chip("lunc") + '</div>' +
      '<div class="wl-bar"><i class="lunc" style="width:' + (score.lunc / total * 100).toFixed(1) + '%"></i><i class="luna" style="width:' + (score.luna / total * 100).toFixed(1) + '%"></i></div>' +
      '<div class="wl-side luna">' + chip("luna") + '<span class="wl-n">' + score.luna + "</span></div></div>" +
      '<div class="wl-grid">' + rows.map((r) => '<div class="wl-cell"><span class="muted">' + r.label + '</span><b class="' + (r.lead || "") + '">' + (r.lead === "luna" || r.lead === "lunc" ? NAME[r.lead] : r.lead === "tie" ? "Tie" : "—") + "</b></div>").join("") + "</div>" +
      '<div class="muted small mt-s">One point per metric. "Leads" means larger, except top-10 stake share where lower is less concentrated. Size metrics are not quality scores.</div>';
  }

  function poolComposition(c) {
    const p = X().communityPool && X().communityPool[c];
    if (!p) return '<div class="muted">Unavailable</div>';
    const rows = p.rows.filter((r) => r.value != null && r.value >= 1);
    const top = rows.slice(0, 6);
    const rest = rows.slice(6).reduce((s, r) => s + r.value, 0) + p.rows.filter((r) => r.value != null && r.value < 1).reduce((s, r) => s + r.value, 0);
    const unpriced = p.count - p.priced;
    const palette = c === "lunc" ? ["#4f8cff", "#7aa7ff", "#2d5fc4", "#a9c6ff", "#1f448f", "#c9dbff"] : ["#f2c14e", "#f6d98a", "#b88a22", "#fbe9bd", "#8a6618", "#fff3d1"];
    const items = top.map((r, i) => ({ sym: r.sym, value: r.value, color: palette[i] }));
    if (rest > 0) items.push({ sym: "Other priced", value: rest, color: "#3a3a42" });
    return '<div class="sb-title">' + chip(c) + '<b>' + usd(p.total) + "</b></div>" +
      '<div class="stack">' + items.map((it) => '<i style="width:' + (it.value / (p.total || 1) * 100).toFixed(2) + "%;background:" + it.color + '" title="' + esc(it.sym) + '"></i>').join("") + "</div>" +
      '<div class="pool-list">' + items.map((it) => '<div class="pool-row2"><span><i class="sw" style="background:' + it.color + '"></i>' + esc(it.sym) + '</span><b>' + usd(it.value) + '</b><span class="muted">' + (it.value / (p.total || 1) * 100).toFixed(1) + "%</span></div>").join("") + "</div>" +
      '<div class="muted small">' + p.count + " denoms · " + p.priced + " priced" + (unpriced ? " · " + unpriced + " unpriced (small balances)" : "") + "</div>";
  }

  function activityBars() {
    const x = X();
    const g = (c) => { const a = x.activity && x.activity[c]; return a && a.last24h ? a.last24h : null; };
    const l = g("luna"), k = g("lunc");
    const m = Math.max(l ? l.txs : 0, k ? k.txs : 0) || 1;
    const row = (c, a) => '<div class="ry-bar-row"><span>' + chip(c) + '</span><div class="apr-bar"><i class="' + c + '" style="width:' + (a ? a.txs / m * 100 : 0).toFixed(1) + '%"></i></div><b>' + (a ? F.num(a.txs) : "—") + "</b></div>";
    const per = (a) => (a && a.blocks ? (a.txs / a.blocks).toFixed(2) : "—");
    return '<div class="ry-bars">' + row("lunc", k) + row("luna", l) + "</div>" +
      '<div class="muted small">Transactions in the last 24h from block headers · per block: LUNC ' + per(k) + ", LUNA " + per(l) + "</div>";
  }

  function headtohead() {
    const rows = h2hMetrics();
    const x = X();
    const groups = [];
    for (const r of rows) { let g = groups.find((q) => q.name === r.group); if (!g) { g = { name: r.group, rows: [] }; groups.push(g); } g.rows.push(r); }
    const mirror = '<div class="mirror"><div class="mirror-head"><span class="lunc">◀ LUNC</span><span></span><span class="luna">LUNA ▶</span></div>' +
      groups.map((g) => '<div class="m-group">' + g.name + "</div>" + g.rows.map((r) => mirrorRow(r.label, r.l, r.k, r.fmt, { share: r.key !== "tvl30" && !/stake|top10/.test(r.key) })).join("")).join("") + "</div>";
    return '<div class="gov-hero"><img src="assets/octopus.svg" alt="" width="56" height="50" /><div><h2>Head to head</h2><div class="muted">Market, treasury, DeFi, activity and security for both chains.</div></div></div>' +
      '<div class="mt">' + card("Who leads", whoLeads(rows), rows.filter((r) => r.lead).length + " metrics") + "</div>" +
      '<div class="grid-2 mt">' + card("Mirrored comparison", mirror, "LUNC ◀ ▶ LUNA") +
        '<div class="stack-cards">' + card("Community pool composition", '<div class="grid-2 tight">' + poolComposition("lunc") + poolComposition("luna") + "</div>" + detailLinks("treasury", "treasury"), "USD") +
        card("Activity · transactions", activityBars() + '<div class="chart-box sm"><canvas id="actChart"></canvas></div><div class="muted small" id="actNote"></div>' + detailLinks("network", "activity"), "last 24h") + "</div></div>" +
      '<div class="grid-2 mt">' + card("DeFi TVL trend", '<div class="chart-box"><canvas id="h2hTvl"></canvas></div><div class="muted small">DefiLlama chain TVL, last 365 days, indexed to 100 at the start so the trends compare.</div>' + detailLinks("defi", "defi")) +
        card("DEX volume", '<div class="chart-box"><canvas id="dexChart"></canvas></div><div class="muted small" id="dexNote"></div>' + detailLinks("defi", "defi")) + "</div>" +
      '<div class="mt muted small">Data: community pools from chain state priced with CoinGecko/DefiLlama and the Classic oracle for native fiat stables; TVL, protocols and DEX volume from DefiLlama; transactions counted from block headers over the last 24h. Holder/account counts are not shown: no reliable public source covers both chains. Updated ' + (x.generatedAt ? F.utc(x.generatedAt) : "—") + ".</div>";
  }

  // ---------- big moves ----------
  function bigMoves() {
    const out = [];
    const today = new Date().toISOString().slice(0, 10);
    for (const c of ["luna", "lunc"]) {
      const p = px(c);
      if (p.change24h != null && Math.abs(p.change24h) >= 10) out.push({ t: Date.now(), c, kind: "price", tone: p.change24h > 0 ? "good" : "risk", text: NAME[c] + " " + (p.change24h > 0 ? "+" : "") + p.change24h.toFixed(1) + "% in 24h" });
      if (p.change7d != null && Math.abs(p.change7d) >= 20) out.push({ t: Date.now(), c, kind: "price", tone: p.change7d > 0 ? "good" : "risk", text: NAME[c] + " " + (p.change7d > 0 ? "+" : "") + p.change7d.toFixed(1) + "% in 7 days" });
    }
    // daily closes: ±10% day-over-day in the last 30 days
    const d = daily();
    for (const c of ["luna", "lunc"]) {
      const i = c === "luna" ? 1 : 2;
      const rows = d.filter((r) => r[i] > 0).slice(-31);
      for (let j = 1; j < rows.length; j++) {
        const ch = (rows[j][i] / rows[j - 1][i] - 1) * 100;
        if (Math.abs(ch) >= 10) out.push({ t: dayMs(rows[j][0]), c, kind: "price", tone: ch > 0 ? "good" : "risk", text: NAME[c] + " daily close " + (ch > 0 ? "+" : "") + ch.toFixed(1) + "%" });
      }
    }
    // ratio vs prior 30 days
    const rs = d.filter((r) => r[1] > 0 && r[2] > 0).map((r) => ({ d: r[0], y: r[1] / r[2] }));
    if (rs.length > 31) {
      const last = rs[rs.length - 1];
      const prev = rs.slice(-31, -1).map((r) => r.y);
      const hi = Math.max.apply(null, prev), lo = Math.min.apply(null, prev);
      const live = px("luna").price && px("lunc").price ? px("luna").price / px("lunc").price : last.y;
      if (live > hi) out.push({ t: Date.now(), c: "ratio", kind: "ratio", tone: "warn", text: "LUNA/LUNC ratio broke above its 30-day high (" + F.num(live, 0) + " vs " + F.num(hi, 0) + ")" });
      else if (live < lo) out.push({ t: Date.now(), c: "ratio", kind: "ratio", tone: "warn", text: "LUNA/LUNC ratio broke below its 30-day low (" + F.num(live, 0) + " vs " + F.num(lo, 0) + ")" });
      else out.push({ t: Date.now(), c: "ratio", kind: "ratio", tone: "flat", info: true, text: "LUNA/LUNC ratio " + F.num(live, 0) + " is inside its 30-day range (" + F.num(lo, 0) + " – " + F.num(hi, 0) + ")" });
    }
    // burn spikes: day > 2x trailing 30-day median
    const b = X().burns;
    if (b && b.days) {
      const days = b.days.filter((x) => x.d < today);
      for (let j = 30; j < days.length; j++) {
        const win = days.slice(j - 30, j).map((x) => x.lunc).sort((a, z) => a - z);
        const med = win[Math.floor(win.length / 2)];
        if (med > 0 && days[j].lunc > 2 * med) out.push({ t: dayMs(days[j].d), c: "lunc", kind: "burn", tone: "good", text: "LUNC burn spike: " + big(days[j].lunc) + " LUNC, " + (days[j].lunc / med).toFixed(1) + "× the 30-day median" });
      }
    }
    // staking ratio shifts >= 1 percentage point day over day
    const ss = (S().history && S().history.supplyStake) || {};
    for (const c of ["luna", "lunc"]) {
      const rows = (ss[c] || []).filter((r) => r[1] > 0 && r[2] != null);
      for (let j = 1; j < rows.length; j++) {
        const a = rows[j - 1][2] / rows[j - 1][1], z = rows[j][2] / rows[j][1];
        if (Math.abs(z - a) >= 0.01) out.push({ t: dayMs(rows[j][0]), c, kind: "stake", tone: z > a ? "good" : "warn", text: NAME[c] + " staking ratio " + (z > a ? "up" : "down") + " " + (Math.abs(z - a) * 100).toFixed(1) + " pts to " + (z * 100).toFixed(1) + "%" });
      }
    }
    out.sort((a, z) => z.t - a.t);
    return out;
  }

  function movesFeed(limit) {
    const all = bigMoves();
    const list = limit ? all.slice(0, limit) : all;
    if (!list.length) return '<div class="muted">No big moves detected.</div>';
    return '<div class="feed">' + list.map((m) => '<div class="feed-row ' + m.tone + '"><span class="feed-dot"></span><span class="feed-date">' + (m.t > Date.now() - 3600e3 ? "Now" : dateLabel(m.t)) + '</span><span class="feed-kind">' + m.kind + '</span><span class="feed-text">' + esc(m.text) + "</span></div>").join("") + "</div>";
  }

  function moves() {
    return '<div class="grid-2"><div>' + card("Big moves", movesFeed(), "last 30 days · ±10% days, ratio breaks, burn spikes, staking shifts") + '</div><div id="alertHost"></div></div>';
  }

  function overviewMoves() {
    return card("Big moves", movesFeed(5) + '<div class="card-foot"><a href="#moves">All big moves &amp; alerts →</a></div>', '<a class="small" href="#moves">Alerts</a>');
  }

  // ---------- charts ----------
  function draw(tab) {
    if (!root.Chart) return;
    if (tab === "splitscore") {
      C.line("rsChart", { series: [{ label: "LUNA/LUNC relative strength (split = 100)", color: "#e0242f", data: rsSeries(), fill: true }], log: String(ui.rs.log) === "true", yFmt: (v) => C.compact(v) });
    }
    if (tab === "supply") {
      const ls = lunaSupplySeries(), ks = luncSupplySeries();
      const start = ks.length ? ks[0].d : (ls[0] && ls[0].d);
      const l2 = ls.filter((r) => !start || r.d >= start), k2 = ks.filter((r) => !start || r.d >= start);
      const lb = l2[0] && l2[0].v, kb = k2[0] && k2[0].v;
      C.line("raceChart", { series: [
        { label: "LUNC supply", color: COL.lunc, data: kb ? k2.map((r) => ({ x: dayMs(r.d), y: (r.v / kb) * 100 })) : [] },
        { label: "LUNA supply", color: COL.luna, data: lb ? l2.map((r) => ({ x: dayMs(r.d), y: (r.v / lb) * 100 })) : [] }
      ], yFmt: (v) => v.toFixed(2) });
    }
    if (tab === "headtohead") {
      const x = X();
      const act = [];
      const counts = {};
      for (const c of ["lunc", "luna"]) {
        const a = x.activity && x.activity[c];
        const days = ((a && a.days) || []).filter((r) => r.txs > 0);
        counts[c] = days.length;
        act.push({ label: NAME[c] + " txs/day", color: COL[c], data: days.map((r) => ({ x: dayMs(r.d), y: r.txs })), axis: c === "lunc" ? "y" : "y2" });
      }
      const acv = document.getElementById("actChart");
      if (acv && counts.lunc >= 3 && counts.luna >= 3) C.line("actChart", { series: act, yColor: COL.lunc, y2Color: COL.luna });
      else if (acv) acv.parentElement.hidden = true;
      const note = document.getElementById("actNote");
      if (note) {
        const f = (c) => { const a = x.activity && x.activity[c]; return a && a.last24h ? NAME[c] + " " + F.num(a.last24h.txs) + " in the last 24h" : NAME[c] + " —"; };
        note.textContent = "Daily counts from block headers. LUNA days include active accounts from the LUNA dashboard where available. History builds up day by day.";
      }
      const tv = [];
      for (const c of ["lunc", "luna"]) {
        const s = ((x.defi && x.defi[c]) || {}).tvlSeries || [];
        const base = s.find((p) => p[1] > 0);
        tv.push({ label: NAME[c] + " TVL", color: COL[c], data: base ? s.filter((p) => p[1] > 0).map((p) => ({ x: p[0] * 1000, y: (p[1] / base[1]) * 100 })) : [] });
      }
      C.line("h2hTvl", { series: tv, yFmt: (v) => v.toFixed(0) });
      const dx = [];
      for (const c of ["lunc", "luna"]) {
        const s = (((x.defi && x.defi[c]) || {}).dex || {}).chart || [];
        dx.push({ label: NAME[c] + " DEX volume", color: COL[c], data: s.map((p) => ({ x: p[0] * 1000, y: p[1] })), axis: c === "lunc" ? "y" : "y2" });
      }
      C.line("dexChart", { series: dx, yColor: COL.lunc, y2Color: COL.luna, yFmt: (v) => "$" + C.compact(v), y2Fmt: (v) => "$" + C.compact(v) });
      const dn = document.getElementById("dexNote");
      if (dn) {
        const f = (c) => { const dd = ((x.defi && x.defi[c]) || {}).dex; return dd ? NAME[c] + " 24h " + usd(dd.total24h) + " · 30d " + usd(dd.total30d) : NAME[c] + " —"; };
        dn.textContent = f("lunc") + " · " + f("luna") + ". DefiLlama DEX volume; left axis LUNC, right axis LUNA.";
      }
    }
  }

  function splitscore() {
    return scoreboard() + '<div class="mt">' + card("Relative strength · LUNA vs LUNC", '<div class="toolbar">' + seg("rs.log", [["true", "Log"], ["false", "Linear"]], ui.rs.log) + '<span class="zoom-btns"><button type="button" data-zoom="rsChart:reset">Reset</button></span></div><div class="chart-box lg"><canvas id="rsChart"></canvas></div><div class="muted small">LUNA/LUNC price ratio indexed to 100 at the split baseline. Below 100 means LUNA has lost more (or gained less) than LUNC since then. Scroll or pinch to zoom, drag to pan.</div>', "split = 100") + "</div>";
  }

  function whoLeadsMini() {
    if (!S().extra) return "";
    const rows = h2hMetrics();
    const score = { luna: 0, lunc: 0 };
    rows.forEach((r) => { if (r.lead === "luna" || r.lead === "lunc") score[r.lead]++; });
    const total = score.luna + score.lunc || 1;
    return '<div class="wl"><div class="wl-side lunc"><span class="wl-n">' + score.lunc + "</span>" + chip("lunc") + '</div>' +
      '<div class="wl-bar"><i class="lunc" style="width:' + (score.lunc / total * 100).toFixed(1) + '%"></i><i class="luna" style="width:' + (score.luna / total * 100).toFixed(1) + '%"></i></div>' +
      '<div class="wl-side luna">' + chip("luna") + '<span class="wl-n">' + score.luna + "</span></div></div>";
  }

  root.SP_MORE = { whoLeadsMini, splitscore, supplyRace, headtohead, moves, overviewMoves, draw, bigMoves, sinceSplit, realYield, ui, scoreboard };
})(typeof window !== "undefined" ? window : this);
