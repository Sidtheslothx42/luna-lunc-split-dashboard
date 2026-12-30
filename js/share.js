// Shareable daily snapshot: 1200×675 PNG in the DeepState style, LUNA and LUNC side by side.
// Download, copy, or open an X post draft. Never posts automatically. Times in UTC.
(function (root) {
  "use strict";
  const SITE = "https://sidtheslothx42.github.io/luna-lunc-split-dashboard/";
  const F = root.SP_FMT;
  const C = root.SP_CHARTS;
  let blobUrl = null;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  function utcNow() { const d = new Date(); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear() + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + " UTC"; }
  const COL = { luna: "#f2c14e", lunc: "#4f8cff" };

  function loadImg(src) { return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  const S = () => root.SP_DATA.S;
  const chain = (c) => S().chains[c] || {};
  const px = (c) => (S().prices && S().prices[c]) || {};
  const price = (v) => C.priceFmt(v);
  const usd = (v) => (v == null ? "—" : "$" + C.compact(v));
  const pct = (v) => (v == null ? "—" : (v * 100).toFixed(1) + "%");
  const chg = (v) => (v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2) + "%");

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  async function drawCard(cv) {
    const W = 1200, H = 675;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#050507"); bg.addColorStop(0.6, "#0c0c10"); bg.addColorStop(1, "#141418");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(600, 40, 10, 600, 40, 520);
    glow.addColorStop(0, "rgba(193,18,31,0.20)"); glow.addColorStop(1, "rgba(193,18,31,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#2a2a30"; ctx.lineWidth = 2; ctx.strokeRect(16, 16, W - 32, H - 32);

    try { await document.fonts.load('52px "Black Ops One"'); } catch (e) {}
    const oct = await loadImg("assets/octopus.png");
    if (oct) ctx.drawImage(oct, 44, 34, 92, 82);
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    ctx.fillStyle = "#f1f2f4"; ctx.font = '52px "Black Ops One", Impact, sans-serif';
    ctx.fillText("LUNA vs LUNC", 150, 92);
    ctx.fillStyle = "#a3a8b3"; ctx.font = "500 18px system-ui, sans-serif";
    ctx.fillText("SPLIT DASHBOARD · " + utcNow(), 152, 118);
    ctx.textAlign = "right"; ctx.fillStyle = "#e0242f"; ctx.font = '22px "Black Ops One", Impact, sans-serif';
    ctx.fillText("SEPARATE CHAINS · NO REDEMPTION", W - 48, 92);
    ctx.textAlign = "left";

    const pl = px("luna"), pc = px("lunc");
    const ratio = pl.price && pc.price ? pl.price / pc.price : null;
    // centre ratio strip
    ctx.fillStyle = "#a3a8b3"; ctx.font = "600 18px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(ratio ? "1 LUNA ≈ " + F.num(ratio, 0) + " LUNC" : "", W / 2, 160);
    ctx.textAlign = "left";

    const ss = root.SP_MORE && root.SP_MORE.sinceSplit ? root.SP_MORE.sinceSplit() : null;
    const ry = root.SP_MORE && root.SP_MORE.realYield ? root.SP_MORE.realYield() : null;
    const x = S().extra || {};

    const panel = (c, x0) => {
      const p = px(c), s = chain(c);
      const w = 520;
      ctx.fillStyle = "rgba(14,14,16,0.92)"; rr(ctx, x0, 176, w, 380, 14); ctx.fill();
      ctx.strokeStyle = "#26262a"; ctx.lineWidth = 1.5; rr(ctx, x0, 176, w, 380, 14); ctx.stroke();
      ctx.fillStyle = COL[c]; ctx.fillRect(x0, 176, w, 5);
      ctx.fillStyle = COL[c]; ctx.font = '30px "Black Ops One", Impact, sans-serif';
      ctx.fillText(c === "luna" ? "LUNA" : "LUNC", x0 + 24, 222);
      ctx.fillStyle = "#a3a8b3"; ctx.font = "500 16px system-ui, sans-serif";
      ctx.fillText(c === "luna" ? "Terra · phoenix-1" : "Terra Classic · columbus-5", x0 + 124, 220);
      ctx.fillStyle = "#f4f5f7"; ctx.font = "700 54px system-ui, sans-serif";
      ctx.fillText(price(p.price), x0 + 24, 284);
      const items = [["24h", p.change24h], ["7d", p.change7d], ["30d", p.change30d]];
      let cx = x0 + 24;
      ctx.font = "600 20px system-ui, sans-serif";
      for (const [l, v] of items) {
        ctx.fillStyle = "#a3a8b3"; ctx.fillText(l, cx, 316);
        ctx.fillStyle = v > 0 ? "#3ecf8e" : v < 0 ? "#f0635f" : "#a3a8b3";
        const t = chg(v); ctx.fillText(t, cx + 38, 316);
        cx += 150;
      }
      const pool = x.communityPool && x.communityPool[c];
      const rows = [
        ["Market cap", usd(p.marketCap)],
        ["Total supply", C.compact(s.supply)],
        ["Staked", pct(s.bondedRatio)],
        ["Staking APR", c === "lunc" ? (ry && ry.lunc.apr != null ? "~" + pct(ry.lunc.apr) : "0%") : pct(s.stakingApr)],
        [c === "lunc" ? "Burn tax" : "Inflation", c === "lunc" ? pct(s.burnTax) : pct(s.inflation)],
        ["Validators", s.activeValidators != null ? String(s.activeValidators) : "—"],
        ["$1,000 at split →", ss ? "$" + ss[c].now.toFixed(ss[c].now < 10 ? 2 : 0) : "—"],
        ["Community pool", pool ? usd(pool.total) : "—"]
      ];
      rows.forEach((r, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const rx = x0 + 24 + col * 246, ry0 = 356 + row * 48;
        ctx.fillStyle = "#a3a8b3"; ctx.font = "500 14px system-ui, sans-serif"; ctx.fillText(r[0].toUpperCase(), rx, ry0);
        ctx.fillStyle = "#eceef1"; ctx.font = "700 24px system-ui, sans-serif"; ctx.fillText(r[1], rx, ry0 + 27);
      });
    };
    panel("lunc", 48);
    panel("luna", 632);

    // centre divider
    ctx.fillStyle = "#e0242f"; ctx.font = '34px "Black Ops One", Impact, sans-serif'; ctx.textAlign = "center";
    ctx.fillText("≠", W / 2, 380);
    ctx.textAlign = "left";

    // footer strip
    ctx.fillStyle = "#a3a8b3"; ctx.font = "500 17px system-ui, sans-serif";
    const rs = ss && ss.rs != null ? "LUNA/LUNC relative strength since the split: " + ss.rs.toFixed(2) + " (split = 100)" : "";
    ctx.fillText(rs, 48, 600);
    ctx.textAlign = "right";
    ctx.fillText("sidtheslothx42.github.io/luna-lunc-split-dashboard", W - 48, 600);
    ctx.textAlign = "left";
    ctx.fillStyle = "#6f7480"; ctx.font = "500 14px system-ui, sans-serif";
    ctx.fillText("Sources: phoenix-1 & columbus-5 chain data, CoinGecko prices. Spot values only. Not financial advice.", 48, 632);
    return cv;
  }

  function toBlob(cv) { return new Promise((res) => cv.toBlob(res, "image/png")); }
  function status(msg) { const el = document.getElementById("shareStatus"); if (el) el.textContent = msg; }
  function tweetUrl() {
    const pl = px("luna"), pc = px("lunc");
    const ratio = pl.price && pc.price ? pl.price / pc.price : null;
    const text = "LUNA vs LUNC split snapshot\n" +
      "LUNC " + price(pc.price) + " (" + chg(pc.change24h) + " 24h)\n" +
      "LUNA " + price(pl.price) + " (" + chg(pl.change24h) + " 24h)\n" +
      (ratio ? "1 LUNA ≈ " + F.num(ratio, 0) + " LUNC · " : "") + "separate chains, no redemption";
    return "https://twitter.com/intent/tweet?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(SITE);
  }

  function panelHtml() {
    return '<div class="card share-panel"><h3>Share snapshot<span class="right muted small">1200 × 675 PNG</span></h3>' +
      '<div class="share-grid"><canvas id="shareCanvas" class="share-canvas" width="1200" height="675" aria-label="LUNA vs LUNC snapshot"></canvas>' +
      '<div class="share-actions"><button type="button" class="btn" id="shareDownload">Download PNG</button>' +
      '<button type="button" class="btn" id="shareCopy">Copy image</button>' +
      '<a class="btn" id="shareX" href="#" target="_blank" rel="noopener">Post on X ↗</a>' +
      '<a class="btn" id="shareDaily" href="data/card-latest.png" target="_blank" rel="noopener">Daily card ↗</a>' +
      '<span class="muted small" id="shareStatus">Attach the downloaded image to your post. Nothing is posted automatically.</span></div></div></div>';
  }

  async function refreshCanvas() {
    const cv = document.getElementById("shareCanvas");
    if (!cv) return;
    await drawCard(cv);
    const x = document.getElementById("shareX");
    if (x) x.href = tweetUrl();
  }

  async function download() {
    const cv = document.getElementById("shareCanvas");
    if (!cv) return;
    await drawCard(cv);
    const blob = await toBlob(cv);
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl; a.download = "luna-lunc-split-" + new Date().toISOString().slice(0, 10) + ".png";
    document.body.appendChild(a); a.click(); a.remove();
    status("PNG downloaded.");
  }
  async function copy() {
    const cv = document.getElementById("shareCanvas");
    if (!cv) return;
    try {
      if (!navigator.clipboard || !root.ClipboardItem) throw new Error("unsupported");
      await drawCard(cv);
      const blob = await toBlob(cv);
      await navigator.clipboard.write([new root.ClipboardItem({ "image/png": blob })]);
      status("Image copied to the clipboard.");
    } catch (e) { status("Copy isn't available in this browser. Use Download PNG instead."); }
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("#shareDownload")) download();
    if (e.target.closest("#shareCopy")) copy();
  });

  root.SP_SHARE = { drawCard, panelHtml, refreshCanvas };
})(typeof window !== "undefined" ? window : this);
