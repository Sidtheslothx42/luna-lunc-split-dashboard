import { chromium } from "/workspace/terra-governance-tracker/test/tools/node_modules/playwright/index.mjs";
const base = process.argv[2] || "http://127.0.0.1:8893/";
const tag = process.argv[3] || "local";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const report = [];
for (const width of [1440, 390]) {
  for (const embed of [false, true]) {
    for (const tab of (process.env.TABS ? process.env.TABS.split(",") : ["overview", "splitscore", "prices", "headtohead", "supply", "chains", "validators", "governance", "moves"])) {
      if (embed && !["overview", "headtohead", "splitscore"].includes(tab)) continue;
      const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 1000 }, isMobile: width < 600, hasTouch: width < 600 });
      const p = await ctx.newPage();
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      await p.goto(base + (embed ? "?embed=1" : "") + "#" + tab, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => errors.push("goto " + e.message));
      await p.waitForTimeout(3500);
      const ov = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, embed: document.documentElement.classList.contains("embed"), topbar: getComputedStyle(document.querySelector(".topbar")).display, open: !!document.querySelector(".embed-open"), status: document.getElementById("topStatusText").textContent }));
      const file = `test/shots/${tag}-${tab}-${embed ? "embed-" : ""}${width}.png`;
      await p.screenshot({ path: file, fullPage: true });
      report.push({ file, errors, overflow: ov.sw > ov.cw + 1 ? ov : null, embed: ov.embed, topbar: ov.topbar, open: ov.open, status: ov.status });
      await ctx.close();
    }
  }
}
await browser.close();
for (const r of report) console.log(JSON.stringify(r));
const bad = report.filter((r) => r.errors.length || r.overflow);
console.log(bad.length ? "ISSUES " + bad.length : "ALL OK");
