// App shell: tab routing, refresh loop, status and footer. Times in UTC.
(function (root) {
  "use strict";
  const F = root.SP_FMT;
  const CFG = root.SP_CONFIG;
  const TABS = ["overview", "splitscore", "prices", "headtohead", "supply", "chains", "validators", "governance", "moves"];
  const state = { tab: "overview" };

  function tabFromHash() {
    const h = (location.hash || "").replace(/^#/, "").split("/")[0];
    return TABS.includes(h) ? h : null;
  }

  function show(tab) {
    state.tab = tab;
    for (const t of TABS) {
      const el = document.getElementById("tab-" + t);
      if (el) el.hidden = t !== tab;
    }
    document.querySelectorAll(".tabbar a[data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
    try { localStorage.setItem("sp_tab", tab); } catch (e) {}
    render();
    window.scrollTo({ top: 0 });
    document.dispatchEvent(new Event("tg-tab"));
  }

  function render() {
    try { root.SP_VIEWS.render(state.tab); } catch (e) { console.error(e); }
    status();
  }

  function status() {
    const S = root.SP_DATA.S;
    const el = document.getElementById("topStatus");
    const txt = document.getElementById("topStatusText");
    const banner = document.getElementById("banner");
    const liveCount = ["luna", "lunc", "prices"].filter((k) => S.live[k]).length;
    const snapAge = S.snapshotAt ? Date.now() - Date.parse(S.snapshotAt) : null;
    el.classList.remove("stale", "err");
    if (liveCount === 3) txt.textContent = "Live · " + F.utc(S.loadedAt);
    else if (liveCount > 0) { el.classList.add("stale"); txt.textContent = "Partly live · " + F.utc(S.loadedAt); }
    else if (S.snapshot) { el.classList.add("stale"); txt.textContent = "Snapshot · " + F.utc(S.snapshotAt); }
    else { el.classList.add("err"); txt.textContent = "Data unavailable"; }

    const msgs = [];
    if (liveCount < 3 && S.snapshot) {
      const missing = [["luna", "LUNA chain"], ["lunc", "LUNC chain"], ["prices", "prices"]].filter((m) => !S.live[m[0]]).map((m) => m[1]);
      msgs.push("Live " + missing.join(", ") + " unavailable; showing the hourly snapshot from " + F.utc(S.snapshotAt) + ".");
    }
    if (snapAge != null && snapAge > 3 * 3600e3) msgs.push("The hourly snapshot is " + Math.round(snapAge / 3600e3) + " hours old.");
    if (!S.snapshot && liveCount === 0) msgs.push("Could not load data. Retrying automatically.");
    banner.hidden = !msgs.length;
    banner.textContent = msgs.join(" ");
    banner.className = "banner" + (liveCount === 0 ? " err" : " stale");

    const src = document.getElementById("footerSources");
    const px = S.prices ? S.prices.source : "—";
    src.innerHTML = 'Sources: phoenix-1 and columbus-5 LCDs · prices ' + F.esc(px) + ' · price history CoinGecko (via DefiLlama) · TVL and DEX volume DefiLlama · community pools on-chain · LUNC burns Terra Classic dashboard · transactions from block headers · exchanges · <a href="' + CFG.govTracker + '">Terra Governance Tracker</a>';
    document.getElementById("footerUpdated").textContent = "Last updated " + F.utc(S.loadedAt || S.snapshotAt, { seconds: true }) + (S.snapshotAt ? " · snapshot " + F.utc(S.snapshotAt) : "");
  }

  async function refresh() {
    await root.SP_DATA.refreshLive();
    render();
    if (root.SP_ALERTS) { try { root.SP_ALERTS.check(); } catch (e) { console.error(e); } }
  }

  async function init() {
    let tab = tabFromHash();
    if (!tab) { try { tab = localStorage.getItem("sp_tab"); } catch (e) {} }
    if (!TABS.includes(tab)) tab = "overview";
    state.tab = tab;
    await root.SP_DATA.loadStatic();
    show(tab);
    await refresh();
    setInterval(refresh, CFG.refreshMs);
  }

  window.addEventListener("hashchange", () => {
    const t = tabFromHash();
    if (t && t !== state.tab) show(t);
  });
  // charts need Chart.js (defer); re-render once loaded
  window.addEventListener("load", () => { if (root.SP_DATA.S.snapshot || root.SP_DATA.S.loadedAt) render(); });

  root.SP_APP = { state, render, show };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : this);
