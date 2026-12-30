// Views for the six tabs. Visual first: cards, mirrored bars, charts. Times in UTC.
(function (root) {
  "use strict";
  const F = root.SP_FMT;
  const C = root.SP_CHARTS;
  const CFG = root.SP_CONFIG;
  const esc = F.esc;
  const COL = { luna: "#f2c14e", lunc: "#4f8cff" };
  const NAME = { luna: "LUNA", lunc: "LUNC" };
  const CHAIN = { luna: "Terra · phoenix-1", lunc: "Terra Classic · columbus-5" };

  const ui = {
    price: { range: "all", log: true, mode: "usd" },
    ratio: { range: "all", log: true },
    mcap: { log: false },
    perf: { range: "30d" },
    tvl: { range: "90d", log: false },
    supply: { chain: "both" }
  };

  // ---------- formatting ----------
  function price(v) { return C.priceFmt(v); }
  function pctPts(v, d) { // v in percent units (CoinGecko)
    if (v == null || !isFinite(v)) return '<span class="muted">—</span>';
    const cls = v > 0.05 ? "up" : v < -0.05 ? "down" : "flat";
    return '<span class="' + cls + '">' + (v > 0 ? "+" : "") + v.toFixed(d == null ? 2 : d) + "%</span>";
  }
  function pctFrac(v, d) { return v == null || !isFinite(v) ? "—" : (v * 100).toFixed(d == null ? 1 : d) + "%"; }
  function big(v) { return C.compact(v); }
  function usd(v) { return v == null ? "—" : "$" + C.compact(v); }
  function chgClass(v) { return v > 0 ? "up" : v < 0 ? "down" : ""; }

  function card(title, body, right, cls) {
    return '<div class="card ' + (cls || "") + '"><h3>' + title + (right ? '<span class="right">' + right + "</span>" : "") + "</h3>" + body + "</div>";
  }
  function seg(name, options, current) {
    return '<div class="seg" data-seg="' + name + '">' + options.map((o) => '<button type="button" data-val="' + o[0] + '" class="' + (String(current) === String(o[0]) ? "on" : "") + '">' + o[1] + "</button>").join("") + "</div>";
  }
  function chip(c) { return '<span class="cchip ' + c + '"><i class="dot ' + c + '"></i>' + NAME[c] + "</span>"; }

  // ---------- derived ----------
  function D() { return root.SP_DATA.S; }
  function chain(c) { return D().chains[c] || {}; }
  function px(c) { return (D().prices && D().prices[c]) || {}; }

  function daily() { return (D().history && D().history.daily) || []; }
  function rangeDays(r) { return { "7d": 7, "30d": 30, "90d": 90, "1y": 365, all: 1e6 }[r] || 1e6; }
  function sliceDays(rows, r, idxDate) {
    if (r === "all" || !rows.length) return rows;
    const last = Date.parse(rows[rows.length - 1][idxDate || 0] + "T00:00:00Z");
    const start = last - rangeDays(r) * 86400e3;
    return rows.filter((x) => Date.parse(x[idxDate || 0] + "T00:00:00Z") >= start);
  }

  // ---------- hero ----------
  function heroCard(c) {
    const s = chain(c), p = px(c);
    const sparkVals = daily().slice(-30).map((r) => r[c === "luna" ? 1 : 2]);
    const rows = [
      ["Market cap", usd(p.marketCap), p.rank ? "#" + p.rank : ""],
      ["24h volume", usd(p.volume24h), ""],
      ["Circulating", big(p.circulating), "CoinGecko"],
      ["Total supply", big(s.supply), "on-chain"],
      ["Staked", pctFrac(s.bondedRatio), "bonded / supply"],
      ["Staking APR", c === "lunc" && s.inflation === 0 ? "0% <small class=\"muted\">inflation</small>" : pctFrac(s.stakingApr, 1), c === "lunc" ? "rewards from burn tax" : "inflation ÷ staked"],
      ["Inflation", pctFrac(s.inflation, 2), ""],
      [c === "lunc" ? "Burn tax" : "Burn tax", c === "lunc" ? pctFrac(s.burnTax, 2) : "None", c === "lunc" ? "on-chain transfers" : "no burn tax"],
      ["Validators", s.activeValidators != null ? s.activeValidators : "—", s.maxValidators ? "max " + s.maxValidators : ""],
      ["Block", s.height ? F.num(s.height) : "—", ""]
    ];
    return '<div class="hero-card ' + c + '">' +
      '<div class="hero-head"><div>' + chip(c) + '<div class="hero-chain">' + CHAIN[c] + "</div></div>" + C.spark(sparkVals, COL[c], 110, 34) + "</div>" +
      '<div class="hero-price">' + price(p.price) + "</div>" +
      '<div class="hero-chg"><span>24h ' + pctPts(p.change24h) + '</span><span>7d ' + pctPts(p.change7d) + '</span><span>30d ' + pctPts(p.change30d) + "</span></div>" +
      '<div class="hero-range"><span>24h low ' + price(p.low24h) + '</span><span class="rangebar"><i style="' + rangePos(p) + '"></i></span><span>high ' + price(p.high24h) + "</span></div>" +
      '<div class="hero-grid">' + rows.map((r) => '<div class="hk"><span class="hk-l">' + r[0] + '</span><span class="hk-v">' + r[1] + "</span>" + (r[2] ? '<span class="hk-s">' + r[2] + "</span>" : "") + "</div>").join("") + "</div>" +
      "</div>";
  }
  function rangePos(p) {
    if (!p.high24h || !p.low24h || p.high24h === p.low24h) return "left:50%";
    const x = Math.max(0, Math.min(1, (p.price - p.low24h) / (p.high24h - p.low24h)));
    return "left:" + (x * 100).toFixed(1) + "%";
  }

  function splitBanner() {
    const a = px("luna").price, b = px("lunc").price;
    const ratio = a && b ? a / b : null;
    return '<div class="split-banner">' +
      '<div class="sb-side lunc">' + chip("lunc") + '<b>' + price(b) + "</b></div>" +
      '<div class="sb-mid"><div class="sb-neq" aria-hidden="true">≠</div><div class="sb-ratio">' + (ratio ? "1 LUNA ≈ " + F.num(ratio, 0) + " LUNC" : "—") + '</div><div class="sb-note">Spot price ratio only · <b>separate chains, no redemption</b></div></div>' +
      '<div class="sb-side luna">' + chip("luna") + '<b>' + price(a) + "</b></div>" +
      "</div>";
  }

  // ---------- mirrored bars ----------
  function mirrorRow(label, lv, rv, fmt, opts) {
    opts = opts || {};
    let lp, rp;
    if (opts.pct) { lp = (lv || 0) * 100; rp = (rv || 0) * 100; }
    else { const m = Math.max(lv || 0, rv || 0) || 1; lp = ((lv || 0) / m) * 100; rp = ((rv || 0) / m) * 100; }
    const lead = opts.pct ? "" : (lv && rv ? '<span class="m-x">' + (lv >= rv ? (lv / rv) : (rv / lv)).toFixed(lv / rv >= 100 || rv / lv >= 100 ? 0 : 1) + "× " + (lv >= rv ? "LUNA" : "LUNC") + "</span>" : "");
    return '<div class="mrow"><div class="m-val lunc">' + fmt(rv) + '</div><div class="m-bar r"><i style="width:' + rp.toFixed(1) + '%"></i></div>' +
      '<div class="m-label">' + label + lead + '</div><div class="m-bar l"><i style="width:' + lp.toFixed(1) + '%"></i></div><div class="m-val luna">' + fmt(lv) + "</div></div>";
  }
  function mirrored() {
    const L = chain("luna"), C2 = chain("lunc"), pl = px("luna"), pc = px("lunc");
    const tvl = latestTvl();
    const rows = [
      mirrorRow("Market cap", pl.marketCap, pc.marketCap, usd),
      mirrorRow("24h volume", pl.volume24h, pc.volume24h, usd),
      mirrorRow("Volume ÷ market cap", pl.marketCap ? pl.volume24h / pl.marketCap : null, pc.marketCap ? pc.volume24h / pc.marketCap : null, (v) => pctFrac(v), { pct: true }),
      mirrorRow("Staked share", L.bondedRatio, C2.bondedRatio, (v) => pctFrac(v), { pct: true }),
      mirrorRow("Staking APR (inflation)", L.stakingApr, C2.stakingApr || 0, (v) => pctFrac(v), { pct: true }),
      mirrorRow("Inflation", L.inflation, C2.inflation, (v) => pctFrac(v, 2), { pct: true }),
      mirrorRow("Active validators", L.activeValidators, C2.activeValidators, (v) => (v == null ? "—" : v)),
      mirrorRow("DeFi TVL", tvl.luna, tvl.lunc, usd)
    ];
    return '<div class="mirror"><div class="mirror-head"><span class="lunc">◀ LUNC</span><span></span><span class="luna">LUNA ▶</span></div>' + rows.join("") +
      '<div class="mirror-note muted small">Bars compare the two chains with each other (share-type metrics use a 0–100% scale). Supply counts are separate tokens and are not interchangeable.</div></div>';
  }
  function latestTvl() {
    const t = (D().snapshot && D().snapshot.tvl) || {};
    const last = (a) => (a && a.length ? a[a.length - 1][1] : null);
    return { luna: last(t.luna), lunc: last(t.lunc) };
  }

  // ---------- ratio helpers ----------
  function ratioSeries() {
    return daily().filter((r) => r[1] > 0 && r[2] > 0).map((r) => ({ d: r[0], x: C.dayMs(r[0]), y: r[1] / r[2] }));
  }
  function ratioStats(pts) {
    if (!pts.length) return null;
    const ys = pts.map((p) => p.y);
    const cur = ys[ys.length - 1];
    const ago = (n) => (pts.length > n ? pts[pts.length - 1 - n].y : null);
    const ch = (n) => { const a = ago(n); return a ? (cur / a - 1) * 100 : null; };
    let hi = pts[0], lo = pts[0];
    for (const p of pts) { if (p.y > hi.y) hi = p; if (p.y < lo.y) lo = p; }
    return { cur, first: pts[0], d7: ch(7), d30: ch(30), d365: ch(365), hi, lo };
  }

  function ratioCards() {
    const st = ratioStats(ratioSeries());
    if (!st) return "";
    const pl = px("luna"), pc = px("lunc");
    const mcr = pl.marketCap && pc.marketCap ? pc.marketCap / pl.marketCap : null;
    const items = [
      ["1 LUNA in LUNC", F.num(st.cur, 0), "today"],
      ["Since split", pctPts((st.cur / st.first.y - 1) * 100, 0), F.num(st.first.y, 0) + " on " + F.utc(st.first.d + "T00:00:00Z", { dateOnly: true })],
      ["30d", pctPts(st.d30), ""],
      ["1y", pctPts(st.d365), ""],
      ["High", F.num(st.hi.y, 0), F.utc(st.hi.d + "T00:00:00Z", { dateOnly: true })],
      ["Low", F.num(st.lo.y, 0), F.utc(st.lo.d + "T00:00:00Z", { dateOnly: true })],
      ["LUNC cap ÷ LUNA cap", mcr ? mcr.toFixed(1) + "×" : "—", "market caps"]
    ];
    return '<div class="stats ratio-stats">' + items.map((i) => '<div class="stat"><div class="l">' + i[0] + '</div><div class="v">' + i[1] + '</div><div class="s muted">' + i[2] + "</div></div>").join("") + "</div>";
  }

  // ---------- overview ----------
  function overview() {
    const gov = (D().snapshot && D().snapshot.governance) || {};
    return splitBanner() +
      '<div class="hero-grid-2">' + heroCard("lunc") + heroCard("luna") + "</div>" +
      '<div class="grid-2 mt">' +
        card("Head to head", mirrored(), '<span class="muted small">LUNC ◀ ▶ LUNA</span>') +
        card("LUNA / LUNC ratio", ratioCards() + '<div class="chart-box sm"><canvas id="ratioMini"></canvas></div><div class="card-foot"><a href="#prices">Open ratio charts →</a></div>', "since the split") +
      "</div>" +
      '<div class="grid-3 mt">' +
        card("Market-cap mix", capMix()) +
        card("Staking vs 67% goal", stakeGoals()) +
        card("Governance", govMini(gov), '<a class="small" href="' + CFG.govTracker + '">Tracker ↗</a>') +
      "</div>" +
      (root.SP_MORE ? '<div class="mt">' + root.SP_MORE.scoreboard() + "</div>" +
        '<div class="grid-2 mt">' + root.SP_MORE.overviewMoves() + card("Head-to-head snapshot", h2hMini(), '<a class="small" href="#headtohead">Full head to head →</a>') + "</div>" +
        '<div class="mt">' + root.SP_SHARE.panelHtml() + "</div>" : "");
  }

  function h2hMini() {
    const rows = root.SP_MORE ? null : null;
    return (root.SP_MORE && root.SP_MORE.whoLeadsMini ? root.SP_MORE.whoLeadsMini() : "") + '<div class="muted small">Community pool, TVL, DEX volume, activity, validators and the "who leads" scoreboard.</div>' +
      '<div class="detail-links"><a href="https://sidtheslothx42.github.io/terra-luna-dashboard/">LUNA dashboard ↗</a><a href="https://sidtheslothx42.github.io/terra-classic-dashboard/">Classic dashboard ↗</a></div>';
  }

  function capMix() {
    const a = px("luna").marketCap, b = px("lunc").marketCap;
    if (!a || !b) return '<div class="muted">Market cap unavailable</div>';
    const t = a + b, pa = (a / t) * 100, pb = (b / t) * 100;
    return '<div class="mix"><div class="mix-bar"><i class="lunc" style="width:' + pb.toFixed(1) + '%"></i><i class="luna" style="width:' + pa.toFixed(1) + '%"></i></div>' +
      '<div class="mix-legend"><span>' + chip("lunc") + " " + pb.toFixed(1) + "% · " + usd(b) + "</span><span>" + chip("luna") + " " + pa.toFixed(1) + "% · " + usd(a) + "</span></div></div>" +
      '<div class="muted small mt-s">Combined ' + usd(t) + " · CoinGecko market caps</div>";
  }

  function gauge(c, v, goal) {
    const p = Math.max(0, Math.min(1, v || 0)) * 100, g = (goal || 0.67) * 100;
    const tone = v >= goal ? "good" : v >= goal * 0.5 ? "warn" : "risk";
    return '<div class="gauge-row"><span class="g-name">' + chip(c) + '</span><div class="gauge"><i class="' + c + '" style="width:' + p.toFixed(1) + '%"></i><b style="left:' + g + '%" title="goal ' + g + '%"></b></div><span class="g-val ' + tone + '">' + pctFrac(v) + "</span></div>";
  }
  function stakeGoals() {
    const L = chain("luna"), K = chain("lunc");
    return '<div class="gauges">' + gauge("lunc", K.bondedRatio, K.goalBonded) + gauge("luna", L.bondedRatio, L.goalBonded) + "</div>" +
      '<div class="muted small mt-s">Bonded ÷ total supply. Marker = goal bonded ' + pctFrac(L.goalBonded || 0.67, 0) + ".</div>" +
      '<div class="kv2 mt-s"><div><span class="muted">LUNC bonded</span><b>' + big(K.bonded) + '</b></div><div><span class="muted">LUNA bonded</span><b>' + big(L.bonded) + "</b></div></div>";
  }

  function govMini(gov) {
    const row = (c) => {
      const g = gov[c];
      if (!g) return '<div class="gov-row">' + chip(c) + ' <span class="muted">unavailable</span></div>';
      const last = g.recent && g.recent[0];
      return '<div class="gov-row">' + chip(c) +
        '<div class="gov-nums"><b>' + g.total + '</b><span class="muted">proposals</span></div>' +
        '<div class="gov-nums"><b class="' + (g.active ? "up" : "") + '">' + g.active + '</b><span class="muted">voting now</span></div>' +
        '<div class="gov-nums"><b>' + g.last90d + '</b><span class="muted">last 90d</span></div>' +
        (last ? '<div class="gov-last"><span class="st ' + esc(last.status) + '">' + esc(last.status) + "</span> #" + last.id + " " + esc((last.title || "").slice(0, 60)) + "</div>" : "") +
        "</div>";
    };
    return row("lunc") + row("luna") + '<div class="card-foot"><a href="' + CFG.govTracker + '">Open Terra Governance Tracker ↗</a></div>';
  }

  // ---------- prices tab ----------
  function prices() {
    const ranges = [["7d", "7D"], ["30d", "30D"], ["90d", "90D"], ["1y", "1Y"], ["all", "Since split"]];
    return '<div class="grid-1">' +
      card("Price history", '<div class="toolbar">' + seg("price.range", ranges, ui.price.range) + seg("price.mode", [["usd", "USD · dual axis"], ["index", "Indexed = 100"]], ui.price.mode) + seg("price.log", [["true", "Log"], ["false", "Linear"]], ui.price.log) +
        '<span class="zoom-btns"><button type="button" data-zoom="priceChart:in">＋</button><button type="button" data-zoom="priceChart:out">－</button><button type="button" data-zoom="priceChart:reset">Reset</button></span></div>' +
        '<div class="chart-box lg"><canvas id="priceChart"></canvas></div><div class="muted small">Scroll or pinch to zoom, drag to pan. Daily closes, UTC. ' + (ui.price.mode === "usd" ? "LUNC on the left axis, LUNA on the right." : "Both start at 100 at the beginning of the selected range.") + "</div>",
        "zoomable") +
      "</div>" +
      '<div class="grid-2 mt">' +
        card("LUNA / LUNC price ratio", '<div class="toolbar">' + seg("ratio.range", ranges, ui.ratio.range) + seg("ratio.log", [["true", "Log"], ["false", "Linear"]], ui.ratio.log) + '<span class="zoom-btns"><button type="button" data-zoom="ratioChart:reset">Reset</button></span></div>' + ratioCards() + '<div class="chart-box"><canvas id="ratioChart"></canvas></div><div class="muted small">LUNC per 1 LUNA, from daily prices since 28 May 2022. Spot ratio only, not a redemption rate.</div>', "since split") +
        card("Market-cap ratio", '<div class="toolbar">' + seg("mcap.log", [["true", "Log"], ["false", "Linear"]], ui.mcap.log) + "</div>" + mcapStats() + '<div class="chart-box"><canvas id="mcapChart"></canvas></div><div class="muted small">LUNC market cap ÷ LUNA market cap, CoinGecko daily, last 365 days.</div>', "365 days") +
      "</div>" +
      '<div class="grid-2 mt">' +
        card("Same window, indexed", '<div class="toolbar">' + seg("perf.range", [["7d", "7D"], ["30d", "30D"], ["90d", "90D"], ["1y", "1Y"]], ui.perf.range) + '</div><div class="perf-legend" id="perfLegend"></div><div class="chart-box"><canvas id="perfChart"></canvas></div>', "start = 100") +
        card("Exchange prints", exchangePrints(), D().snapshot && D().snapshot.exchanges ? F.utc(D().snapshot.exchanges.at) : "") +
      "</div>" +
      '<div class="mt">' + card("Spot value converter", converter(), "not a conversion between chains") + "</div>";
  }

  function mcapStats() {
    const m = ((D().history && D().history.mcap365) || []).filter((r) => r[1] > 0 && r[2] > 0);
    if (!m.length) return "";
    const r = m.map((x) => x[2] / x[1]);
    const cur = r[r.length - 1], first = r[0];
    return '<div class="stats three"><div class="stat"><div class="l">Now</div><div class="v">' + cur.toFixed(2) + '×</div></div><div class="stat"><div class="l">1y ago</div><div class="v">' + first.toFixed(2) + '×</div></div><div class="stat"><div class="l">Change</div><div class="v">' + pctPts((cur / first - 1) * 100, 1) + "</div></div></div>";
  }

  function exchangePrints() {
    const ex = D().snapshot && D().snapshot.exchanges;
    if (!ex) return '<div class="muted">Exchange prices unavailable</div>';
    const col = (c) => {
      const list = ex[c] || [];
      if (!list.length) return '<div class="ex-col"><div>' + chip(c) + '</div><div class="muted">unavailable</div></div>';
      const avg = list.reduce((s, x) => s + x.price, 0) / list.length;
      const hi = list[0], lo = list[list.length - 1];
      const spread = (hi.price / lo.price - 1) * 100;
      const maxDev = Math.max.apply(null, list.map((x) => Math.abs(x.price / avg - 1))) || 0.01;
      return '<div class="ex-col"><div class="ex-head">' + chip(c) + '<span class="muted small">avg ' + price(avg) + "</span></div>" +
        list.map((x) => {
          const dev = x.price / avg - 1;
          const w = (Math.abs(dev) / maxDev) * 50;
          return '<div class="ex-row"><span class="ex-name">' + esc(x.name) + '</span><span class="ex-bar"><i class="' + (dev >= 0 ? "pos" : "neg") + '" style="' + (dev >= 0 ? "left:50%;" : "right:50%;") + "width:" + w.toFixed(1) + '%"></i></span><span class="ex-px">' + price(x.price) + '</span><span class="ex-dev ' + (dev >= 0 ? "up" : "down") + '">' + (dev >= 0 ? "+" : "") + (dev * 100).toFixed(2) + "%</span></div>";
        }).join("") +
        '<div class="ex-spread ' + (spread > 3 ? "risk" : spread > 1 ? "warn" : "good") + '">Gross spread ' + spread.toFixed(2) + "% · " + esc(hi.name) + " vs " + esc(lo.name) + "</div></div>";
    };
    return '<div class="ex-grid">' + col("lunc") + col("luna") + '</div><div class="muted small mt-s">Last trade per exchange (USDT pairs). Before fees and transfers.</div>';
  }

  const conv = { amount: 1000, unit: "usd" };
  function converter() {
    return '<div class="conv"><label>Amount <input id="convAmount" type="number" min="0" step="any" value="' + conv.amount + '" /></label>' +
      seg("conv.unit", [["usd", "USD"], ["lunc", "LUNC"], ["luna", "LUNA"]], conv.unit) + '</div><div class="conv-out" id="convOut">' + convOut() + '</div><div class="muted small">Spot value only. LUNC and LUNA do not redeem for each other.</div>';
  }
  function convOut() {
    const a = Number(conv.amount) || 0;
    const pl = px("luna").price, pc = px("lunc").price, pu = px("ustc") && px("ustc").price;
    let usdV = conv.unit === "usd" ? a : conv.unit === "lunc" ? a * pc : a * pl;
    const cells = [["USD", "$" + F.num(usdV, usdV < 1 ? 6 : 2)], ["LUNC", pc ? F.num(usdV / pc, 2) : "—"], ["LUNA", pl ? F.num(usdV / pl, 4) : "—"], ["USTC", pu ? F.num(usdV / pu, 2) : "—"]];
    return cells.map((c) => '<div class="conv-cell ' + c[0].toLowerCase() + '"><span class="muted">' + c[0] + "</span><b>" + c[1] + "</b></div>").join("");
  }

  // ---------- supply & stake ----------
  function supply() {
    return '<div class="grid-2">' + card("Supply breakdown", supplyBars("lunc")) + card("Supply breakdown", supplyBars("luna")) + "</div>" +
      '<div class="grid-2 mt">' + card("Supply over time", '<div class="chart-box"><canvas id="supplyChart"></canvas></div><div class="muted small" id="supplyNote"></div>', "on-chain total") +
        card("Circulating supply · 1 year", '<div class="chart-box"><canvas id="circChart"></canvas></div><div class="muted small">CoinGecko market cap ÷ price, indexed to 100 at the start. LUNC left axis, LUNA right axis.</div>') + "</div>" +
      '<div class="grid-2 mt">' + card("Staking ratio over time", '<div class="chart-box"><canvas id="stakeChart"></canvas></div><div class="muted small" id="stakeNote"></div>', "bonded ÷ supply") +
        card("Bonded tokens", '<div class="chart-box"><canvas id="bondedChart"></canvas></div><div class="muted small">LUNC left axis, LUNA right axis.</div>') + "</div>" +
      '<div class="grid-3 mt">' + card("Inflation & burn", inflationCard()) + card("Staking yield", aprCard()) + card("Community pool", poolCard()) + "</div>" +
      (root.SP_MORE ? '<div class="mt">' + root.SP_MORE.supplyRace() + "</div>" : "");
  }

  function supplyBars(c) {
    const s = chain(c), p = px(c);
    const total = s.supply;
    const segs = [
      ["Bonded", s.bonded, c],
      ["Unbonding", s.notBonded, "unbond"],
      ["Community pool", s.communityPool, "pool"]
    ];
    const known = segs.reduce((a, x) => a + (x[1] || 0), 0);
    segs.push(["Rest (liquid)", Math.max(0, total - known), "rest"]);
    const circ = p.circulating;
    return '<div class="sb-title">' + chip(c) + '<span class="muted small">' + CHAIN[c] + "</span></div>" +
      '<div class="stack">' + segs.map((x) => '<i class="' + x[2] + '" style="width:' + ((x[1] || 0) / total * 100).toFixed(2) + '%" title="' + x[0] + '"></i>').join("") + "</div>" +
      '<div class="stack-legend">' + segs.map((x) => '<span><i class="sw ' + x[2] + '"></i>' + x[0] + " <b>" + big(x[1]) + "</b> <span class=\"muted\">" + pctFrac((x[1] || 0) / total) + "</span></span>").join("") + "</div>" +
      '<div class="kv2 mt-s"><div><span class="muted">On-chain total</span><b>' + big(total) + '</b></div><div><span class="muted">Circulating (CoinGecko)</span><b>' + big(circ) + "</b></div></div>";
  }

  function inflationCard() {
    const L = chain("luna"), K = chain("lunc");
    const ss = (D().history && D().history.supplyStake) || { luna: [], lunc: [] };
    const change = (rows, days) => {
      if (rows.length < 2) return null;
      const last = rows[rows.length - 1];
      const t = Date.parse(last[0]) - days * 86400e3;
      let base = null;
      for (const r of rows) if (Date.parse(r[0]) <= t) base = r;
      if (!base) base = rows[0];
      return { pct: (last[1] / base[1] - 1) * 100, from: base[0], days: Math.round((Date.parse(last[0]) - Date.parse(base[0])) / 86400e3) };
    };
    const lc = change(ss.luna, 90);
    return '<div class="ib">' +
      '<div class="ib-row">' + chip("lunc") + '<div><span class="muted">Inflation</span><b>' + pctFrac(K.inflation, 2) + '</b></div><div><span class="muted">Burn tax</span><b class="down">' + pctFrac(K.burnTax, 2) + '</b></div><div><span class="muted">Tax to oracle</span><b>' + pctFrac(K.burnTaxSplit, 0) + "</b></div></div>" +
      '<div class="ib-row">' + chip("luna") + '<div><span class="muted">Inflation</span><b class="warn">' + pctFrac(L.inflation, 2) + '</b></div><div><span class="muted">Burn tax</span><b>None</b></div><div><span class="muted">Supply 90d</span><b class="' + (lc && lc.pct > 0 ? "warn" : "good") + '">' + (lc ? (lc.pct > 0 ? "+" : "") + lc.pct.toFixed(2) + "%" : "—") + "</b></div></div>" +
      '</div><div class="muted small mt-s">LUNC has no minting; the burn tax removes tokens on on-chain transfers. LUNA mints new tokens at a fixed inflation rate.</div>';
  }
  function aprCard() {
    const L = chain("luna"), K = chain("lunc");
    const row = (c, s) => '<div class="apr-row">' + chip(c) + '<div class="apr-bar"><i class="' + c + '" style="width:' + Math.min(100, (s.stakingApr || 0) * 100 / 0.4).toFixed(1) + '%"></i></div><b>' + pctFrac(s.stakingApr, 1) + "</b></div>";
    return row("lunc", K) + row("luna", L) + '<div class="muted small mt-s">Inflation-based APR = inflation × (1 − community tax) ÷ staked share, before validator commission. LUNC inflation is 0%; Classic stakers are paid from the burn tax instead.</div>';
  }
  function poolCard() {
    const L = chain("luna"), K = chain("lunc");
    const pl = px("luna").price, pc = px("lunc").price;
    return '<div class="kv2"><div><span>' + chip("lunc") + '</span><b>' + big(K.communityPool) + ' LUNC</b><span class="muted small">' + (pc && K.communityPool ? usd(K.communityPool * pc) : "") + " · " + pctFrac(K.communityPool / K.supply, 2) + ' of supply</span></div>' +
      '<div><span>' + chip("luna") + '</span><b>' + big(L.communityPool) + ' LUNA</b><span class="muted small">' + (pl && L.communityPool ? usd(L.communityPool * pl) : "") + " · " + pctFrac(L.communityPool / L.supply, 2) + " of supply</span></div></div>";
  }

  // ---------- chains tab ----------
  function chains() {
    const L = chain("luna"), K = chain("lunc");
    const facts = (c, s, extra) => '<div class="chain-facts ' + c + '"><div class="sb-title">' + chip(c) + '<span class="muted small">' + CHAIN[c] + "</span></div>" +
      '<div class="fact-grid">' +
      fact("Block", s.height ? F.num(s.height) : "—") + fact("Last block", s.blockTime ? F.utc(s.blockTime, { seconds: true }) : "—") +
      fact("Unbonding", s.unbondingDays ? s.unbondingDays + " days" : "—") + fact("Active validators", s.activeValidators) +
      fact("Open IBC channels", s.ibcOpen != null ? s.ibcOpen : "—") + fact("Burn tax", c === "lunc" ? pctFrac(s.burnTax, 2) : "None") +
      extra + "</div>" +
      '<div class="card-foot"><a href="' + CFG.chains[c].explorer + '">' + CFG.chains[c].explorerName + " ↗</a></div></div>";
    return '<div class="split-banner slim"><div class="sb-mid"><div class="sb-note"><b>A terra1 address does not tell you the chain.</b> LUNC sent to phoenix-1, or LUNA sent to columbus-5, does not arrive and is not converted.</div></div></div>' +
      '<div class="grid-2 mt">' + facts("lunc", K, "") + facts("luna", L, "") + "</div>" +
      '<div class="grid-2 mt">' + card("Terra Classic oracle", oracleCard(), "columbus-5") + card("USTC", ustcCard(), "columbus-5") + "</div>" +
      '<div class="mt">' + card("Chain TVL", '<div class="toolbar">' + seg("tvl.range", [["30d", "30D"], ["90d", "90D"], ["1y", "1Y"], ["all", "All"]], ui.tvl.range) + seg("tvl.log", [["true", "Log"], ["false", "Linear"]], ui.tvl.log) + '</div><div class="perf-legend" id="tvlLegend"></div><div class="chart-box"><canvas id="tvlChart"></canvas></div><div class="muted small">DefiLlama chain TVL in USD.</div>', "DefiLlama") + "</div>" +
      '<div class="mt">' + card("The split", timeline()) + "</div>";
  }
  function fact(l, v) { return '<div class="fact"><span class="muted">' + l + "</span><b>" + (v == null ? "—" : v) + "</b></div>"; }
  function oracleCard() {
    const K = chain("lunc");
    const o = K.oracle || {};
    const mkt = px("lunc").price;
    const diff = o.uusd && mkt ? (o.uusd / mkt - 1) * 100 : null;
    const cells = [["USD", o.uusd], ["EUR", o.ueur], ["KRW", o.ukrw], ["SDR", o.usdr]];
    return '<div class="oracle-grid">' + cells.map((c) => '<div class="fact"><span class="muted">' + c[0] + " / LUNC</span><b>" + (c[1] ? c[1].toPrecision(5) : "—") + '</b><span class="muted small">' + (c[1] ? "1 " + c[0] + " = " + F.num(1 / c[1], 0) + " LUNC" : "") + "</span></div>").join("") + "</div>" +
      '<div class="kv2 mt-s"><div><span class="muted">Oracle vs market</span><b>' + (diff == null ? "—" : pctPts(diff)) + '</b></div><div><span class="muted">Oracle pool</span><b>' + (K.oraclePool ? big(K.oraclePool.lunc) + " LUNC · " + big(K.oraclePool.ustc) + " USTC" : "—") + "</b></div></div>" +
      '<div class="muted small mt-s">Validator oracle votes on columbus-5.</div>';
  }
  function ustcCard() {
    const u = px("ustc") || {}, K = chain("lunc");
    const off = u.price ? (u.price - 1) * 100 : null;
    return '<div class="ustc"><div class="hero-price">' + (u.price ? "$" + u.price.toPrecision(4) : "—") + '</div><div>' + pctPts(u.change24h) + ' <span class="muted small">24h</span></div></div>' +
      '<div class="gauge mt-s"><i class="risk" style="width:' + Math.min(100, (u.price || 0) * 100).toFixed(2) + '%"></i><b style="left:100%"></b></div>' +
      '<div class="kv2 mt-s"><div><span class="muted">From $1 peg</span><b class="risk">' + (off == null ? "—" : off.toFixed(2) + "%") + '</b></div><div><span class="muted">On-chain USTC</span><b>' + big(K.ustcSupply) + "</b></div></div>";
  }
  function timeline() {
    const items = [
      ["May 2022", "The TerraUSD peg broke and the columbus-5 market collapsed."],
      ["May 2022", "columbus-5 kept running and was renamed Terra Classic; its coin became LUNC."],
      ["28 May 2022", "phoenix-1 launched as a separate chain. Its coin is LUNA, airdropped to pre-collapse holders."],
      ["Since", "Two independent chains, each with its own validators, governance and supply."]
    ];
    return '<div class="timeline">' + items.map((i) => '<div class="tl-item"><span class="tl-date">' + i[0] + '</span><span>' + i[1] + "</span></div>").join("") + "</div>";
  }

  // ---------- validators ----------
  function validators() {
    return '<div class="grid-2">' + valCard("lunc") + valCard("luna") + "</div>" +
      '<div class="mt">' + card("Concentration", concentration()) + "</div>";
  }
  function valCard(c) {
    const s = chain(c);
    const top = s.topValidators || [];
    return card(NAME[c] + " active set", '<div class="val-stats"><div><span class="muted">Active</span><b>' + (s.activeValidators ?? "—") + '</b></div><div><span class="muted">Top 1</span><b>' + pctFrac(s.top1Share) + '</b></div><div><span class="muted">Top 10</span><b>' + pctFrac(s.top10Share) + '</b></div><div><span class="muted">Nakamoto</span><b>' + (s.nakamoto ?? "—") + "</b></div></div>" +
      '<div class="vlist">' + top.map((v) => '<div class="vrow"><span class="vr">' + v.rank + '</span><span class="vn" title="' + esc(v.moniker) + '">' + esc(v.moniker) + '</span><span class="vb"><i class="' + c + '" style="width:' + ((v.share || 0) * 100 / ((top[0] && top[0].share) || 1) * 100).toFixed(1) + '%"></i></span><span class="vp">' + pctFrac(v.share) + '</span><span class="vc muted">' + pctFrac(v.commission, 0) + "</span></div>").join("") + "</div>" +
      '<div class="muted small">Top 10 by voting power · last column = commission</div>', CHAIN[c], c);
  }
  function concentration() {
    const L = chain("luna"), K = chain("lunc");
    return '<div class="mirror">' +
      mirrorRow("Top 1 share", L.top1Share, K.top1Share, (v) => pctFrac(v), { pct: true }) +
      mirrorRow("Top 10 share", L.top10Share, K.top10Share, (v) => pctFrac(v), { pct: true }) +
      mirrorRow("Nakamoto coefficient", L.nakamoto, K.nakamoto, (v) => (v == null ? "—" : v)) +
      mirrorRow("Avg commission", L.weightedCommission, K.weightedCommission, (v) => pctFrac(v), { pct: true }) +
      '</div><div class="muted small">Nakamoto = validators needed to hold more than ⅓ of bonded stake. Average commission is weighted by stake.</div>';
  }

  // ---------- governance ----------
  function governance() {
    const gov = (D().snapshot && D().snapshot.governance) || {};
    return '<div class="gov-hero"><img src="assets/octopus.svg" alt="" width="56" height="50" /><div><h2>Governance activity</h2><div class="muted">From the <a href="' + CFG.govTracker + '">Terra Governance Tracker ↗</a>, including the vote-based Constitution.</div></div>' +
      '<a class="btn" href="' + CFG.govTracker + '#constitution/both">Open Constitution ↗</a></div>' +
      '<div class="grid-2 mt">' + govCard("lunc", gov.lunc) + govCard("luna", gov.luna) + "</div>" +
      '<div class="mt">' + card("Proposals per month", '<div class="chart-box"><canvas id="govChart"></canvas></div>', "last 24 months") + "</div>";
  }
  function govCard(c, g) {
    if (!g) return card(NAME[c] + " governance", '<div class="muted">Unavailable</div>');
    const total = g.total || 1;
    const order = ["passed", "rejected", "failed", "voting", "deposit"];
    const counts = g.counts || {};
    const colors = { passed: "good", rejected: "risk", failed: "warn", voting: "vote", deposit: "muted" };
    return card(NAME[c] + " governance", '<div class="val-stats"><div><span class="muted">Total</span><b>' + g.total + '</b></div><div><span class="muted">Voting now</span><b class="' + (g.active ? "up" : "") + '">' + g.active + '</b></div><div><span class="muted">30 days</span><b>' + g.last30d + '</b></div><div><span class="muted">1 year</span><b>' + g.last365d + "</b></div></div>" +
      '<div class="stack">' + order.filter((k) => counts[k]).map((k) => '<i class="' + colors[k] + '" style="width:' + (counts[k] / total * 100).toFixed(2) + '%"></i>').join("") + "</div>" +
      '<div class="stack-legend">' + order.filter((k) => counts[k]).map((k) => '<span><i class="sw ' + colors[k] + '"></i>' + k + " <b>" + counts[k] + "</b></span>").join("") + "</div>" +
      '<div class="plist">' + (g.recent || []).map((p) => '<a class="prow" href="' + CFG.govTracker + "#proposal/" + c + "/" + p.id + '"><span class="st ' + esc(p.status) + '">' + esc(p.status) + '</span><span class="pid">#' + p.id + '</span><span class="pt">' + esc(p.title) + '</span><span class="pd muted">' + F.utc(p.voteEnd, { dateOnly: true }) + "</span></a>").join("") + "</div>" +
      '<div class="card-foot"><a href="' + CFG.govTracker + "#overview/" + c + '">Open ' + NAME[c] + " governance ↗</a></div>", CHAIN[c], c);
  }

  // ---------- render ----------
  const RENDER = { overview, prices, supply, chains, validators, governance };
  if (root.SP_MORE) { RENDER.splitscore = root.SP_MORE.splitscore; RENDER.headtohead = root.SP_MORE.headtohead; RENDER.moves = root.SP_MORE.moves; }

  function render(tab) {
    const el = document.getElementById("tab-" + tab);
    if (!el) return;
    el.innerHTML = RENDER[tab]();
    drawCharts(tab);
    if (root.SP_MORE) { try { root.SP_MORE.draw(tab); } catch (e) { console.error(e); } }
    if (tab === "moves" && root.SP_ALERTS) root.SP_ALERTS.render();
    if (tab === "overview" && root.SP_SHARE) root.SP_SHARE.refreshCanvas().catch((e) => console.error(e));
    if (root.SP_EMBED && root.SP_EMBED.refresh) root.SP_EMBED.refresh();
  }

  function pts(rows, di, vi) { return rows.filter((r) => r[vi] != null && r[vi] > 0).map((r) => ({ x: C.dayMs(r[di]), y: r[vi] })); }

  function drawCharts(tab) {
    if (!root.Chart) return;
    const rows = daily();
    if (tab === "overview") {
      const rs = ratioSeries().map((p) => ({ x: p.x, y: p.y }));
      C.line("ratioMini", { series: [{ label: "LUNC per LUNA", color: "#e0242f", data: rs, fill: true }], log: true, legend: false, zoom: false });
    }
    if (tab === "prices") {
      const r = sliceDays(rows, ui.price.range);
      let series;
      if (ui.price.mode === "index") {
        const base = { lunc: (r.find((x) => x[2] > 0) || [])[2], luna: (r.find((x) => x[1] > 0) || [])[1] };
        series = [
          { label: "LUNC", color: COL.lunc, data: pts(r, 0, 2).map((p) => ({ x: p.x, y: (p.y / base.lunc) * 100 })) },
          { label: "LUNA", color: COL.luna, data: pts(r, 0, 1).map((p) => ({ x: p.x, y: (p.y / base.luna) * 100 })) }
        ];
      } else {
        series = [
          { label: "LUNC (left)", color: COL.lunc, data: pts(r, 0, 2), axis: "y" },
          { label: "LUNA (right)", color: COL.luna, data: pts(r, 0, 1), axis: "y2" }
        ];
      }
      C.line("priceChart", { series, log: String(ui.price.log) === "true", yFmt: ui.price.mode === "index" ? C.compact : C.priceFmt, y2Fmt: C.priceFmt, yColor: ui.price.mode === "index" ? undefined : COL.lunc, y2Color: COL.luna });

      const rr = sliceDays(ratioSeries().map((p) => [p.d, p.y]), ui.ratio.range);
      C.line("ratioChart", { series: [{ label: "LUNC per 1 LUNA", color: "#e0242f", data: pts(rr, 0, 1), fill: true }], log: String(ui.ratio.log) === "true", yFmt: (v) => F.num(v, v < 10 ? 1 : 0) });

      const m = ((D().history && D().history.mcap365) || []).filter((x) => x[1] > 0 && x[2] > 0).map((x) => ({ x: C.dayMs(x[0]), y: x[2] / x[1] }));
      C.line("mcapChart", { series: [{ label: "LUNC cap ÷ LUNA cap", color: "#c9cdd5", data: m, fill: true }], log: String(ui.mcap.log) === "true", yFmt: (v) => v.toFixed(1) + "×" });

      const pr = sliceDays(rows, ui.perf.range);
      const b = { lunc: (pr.find((x) => x[2] > 0) || [])[2], luna: (pr.find((x) => x[1] > 0) || [])[1] };
      const sL = pts(pr, 0, 2).map((p) => ({ x: p.x, y: (p.y / b.lunc) * 100 }));
      const sA = pts(pr, 0, 1).map((p) => ({ x: p.x, y: (p.y / b.luna) * 100 }));
      C.line("perfChart", { series: [{ label: "LUNC", color: COL.lunc, data: sL }, { label: "LUNA", color: COL.luna, data: sA }], yFmt: (v) => v.toFixed(0) });
      const lg = document.getElementById("perfLegend");
      if (lg) lg.innerHTML = chip("lunc") + " " + pctPts(sL.length ? sL[sL.length - 1].y - 100 : null) + " &nbsp; " + chip("luna") + " " + pctPts(sA.length ? sA[sA.length - 1].y - 100 : null);
    }
    if (tab === "supply") {
      const ss = (D().history && D().history.supplyStake) || { luna: [], lunc: [] };
      C.line("supplyChart", { series: [
        { label: "LUNC supply (left)", color: COL.lunc, data: pts(ss.lunc, 0, 1), axis: "y" },
        { label: "LUNA supply (right)", color: COL.luna, data: pts(ss.luna, 0, 1), axis: "y2" }
      ], yColor: COL.lunc, y2Color: COL.luna });
      const note = document.getElementById("supplyNote");
      if (note) note.textContent = "LUNA from archive state since " + (ss.luna[0] ? F.utc(ss.luna[0][0] + "T00:00:00Z", { dateOnly: true }) : "—") + ". LUNC history is recorded hourly from " + (ss.lunc[0] ? F.utc(ss.lunc[0][0] + "T00:00:00Z", { dateOnly: true }) : "—") + " (public Classic nodes keep no archive).";
      const m = (D().history && D().history.mcap365) || [];
      const circ = m.filter((x) => x[1] > 0 && x[2] > 0 && x[3] > 0 && x[4] > 0).map((x) => ({ d: x[0], x: C.dayMs(x[0]), l: x[2] / x[4], a: x[1] / x[3] }));
      if (circ.length) {
        const b0 = circ[0];
        C.line("circChart", { series: [
          { label: "LUNC circulating", color: COL.lunc, data: circ.map((p) => ({ x: p.x, y: (p.l / b0.l) * 100 })), axis: "y" },
          { label: "LUNA circulating", color: COL.luna, data: circ.map((p) => ({ x: p.x, y: (p.a / b0.a) * 100 })), axis: "y2" }
        ], yColor: COL.lunc, y2Color: COL.luna, yFmt: (v) => v.toFixed(1), y2Fmt: (v) => v.toFixed(1) });
      }
      const ratio = (arr) => arr.filter((r) => r[1] > 0 && r[2] != null).map((r) => ({ x: C.dayMs(r[0]), y: (r[2] / r[1]) * 100 }));
      C.line("stakeChart", { series: [
        { label: "LUNC staked %", color: COL.lunc, data: ratio(ss.lunc) },
        { label: "LUNA staked %", color: COL.luna, data: ratio(ss.luna) }
      ], yFmt: (v) => v.toFixed(1) + "%" });
      const sn = document.getElementById("stakeNote");
      if (sn) sn.textContent = note ? note.textContent : "";
      C.line("bondedChart", { series: [
        { label: "LUNC bonded (left)", color: COL.lunc, data: pts(ss.lunc, 0, 2), axis: "y" },
        { label: "LUNA bonded (right)", color: COL.luna, data: pts(ss.luna, 0, 2), axis: "y2" }
      ], yColor: COL.lunc, y2Color: COL.luna });
    }
    if (tab === "chains") {
      const t = (D().snapshot && D().snapshot.tvl) || {};
      const cut = (arr) => {
        if (!arr) return [];
        const days = rangeDays(ui.tvl.range);
        const last = arr.length ? arr[arr.length - 1][0] : 0;
        return arr.filter((p) => p[0] >= last - days * 86400 && p[1] > 0).map((p) => ({ x: p[0] * 1000, y: p[1] }));
      };
      const a = cut(t.lunc), b = cut(t.luna);
      C.line("tvlChart", { series: [{ label: "LUNC · Terra Classic", color: COL.lunc, data: a }, { label: "LUNA · Terra", color: COL.luna, data: b }], log: String(ui.tvl.log) === "true", yFmt: (v) => "$" + C.compact(v) });
      const lg = document.getElementById("tvlLegend");
      const chg = (s) => (s.length > 1 ? (s[s.length - 1].y / s[0].y - 1) * 100 : null);
      if (lg) lg.innerHTML = chip("lunc") + " " + usd(a.length ? a[a.length - 1].y : null) + " " + pctPts(chg(a)) + " &nbsp; " + chip("luna") + " " + usd(b.length ? b[b.length - 1].y : null) + " " + pctPts(chg(b));
    }
    if (tab === "governance") {
      const gov = (D().snapshot && D().snapshot.governance) || {};
      const months = [];
      const now = new Date();
      for (let i = 23; i >= 0; i--) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); months.push(d.toISOString().slice(0, 7)); }
      const cv = document.getElementById("govChart");
      if (cv) {
        if (cv._chart) cv._chart.destroy();
        cv._chart = new root.Chart(cv.getContext("2d"), {
          type: "bar",
          data: { labels: months.map((m) => F.monthLabel(m)), datasets: [
            { label: "LUNC", data: months.map((m) => ((gov.lunc && gov.lunc.monthly) || {})[m] || 0), backgroundColor: COL.lunc },
            { label: "LUNA", data: months.map((m) => ((gov.luna && gov.luna.monthly) || {})[m] || 0), backgroundColor: COL.luna }
          ] },
          options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { x: { ticks: { color: "#a3a8b3", maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }, grid: { display: false } }, y: { ticks: { color: "#a3a8b3", precision: 0 }, grid: { color: "rgba(255,255,255,0.06)" } } }, plugins: { legend: { labels: { color: "#c9cdd5", boxWidth: 14 } } } }
        });
      }
    }
  }

  // ---------- interactions ----------
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".seg button");
    if (b) {
      const [group, key] = b.parentElement.dataset.seg.split(".");
      let v = b.dataset.val;
      if (group === "conv") { conv.unit = v; rerenderActive(); return; }
      ui[group][key] = v;
      rerenderActive();
      return;
    }
    const z = e.target.closest("[data-zoom]");
    if (z) {
      const [id, act] = z.dataset.zoom.split(":");
      if (act === "reset") C.resetZoom(id); else C.zoomBy(id, act === "in" ? 1.3 : 0.75);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target && e.target.id === "convAmount") {
      conv.amount = e.target.value;
      const out = document.getElementById("convOut");
      if (out) out.innerHTML = convOut();
    }
  });
  function rerenderActive() { if (root.SP_APP) root.SP_APP.render(); }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest('[data-seg="rs.log"] button');
    if (b && root.SP_MORE) { root.SP_MORE.ui.rs.log = b.dataset.val; rerenderActive(); }
  });

  root.SP_VIEWS = { render, ui };
})(typeof window !== "undefined" ? window : this);
