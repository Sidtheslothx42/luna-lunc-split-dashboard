import { chromium } from "/workspace/terra-governance-tracker/test/tools/node_modules/playwright/index.mjs";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
for (const width of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 1000 }, isMobile: width < 600 });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto("http://127.0.0.1:8893/test/frame.html", { waitUntil: "networkidle" });
  await p.waitForTimeout(3500);
  const f = p.frames().find((fr) => fr !== p.mainFrame());
  const info = await f.evaluate(() => ({ embed: document.documentElement.classList.contains("embed"), topbar: getComputedStyle(document.querySelector(".topbar")).display, open: (document.querySelector(".embed-open") || {}).href, ext: [...document.querySelectorAll('a[href^="http"]')].every((a) => a.target === "_blank"), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  const parentOv = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await p.screenshot({ path: `test/shots/local-frame-${width}.png` });
  console.log(width, JSON.stringify({ errors, info, parentOv }));
  await ctx.close();
}
// ?embed=0 inside frame should disable
const p = await browser.newPage();
await p.goto("http://127.0.0.1:8893/test/frame.html");
await p.evaluate(() => { document.querySelector("iframe").src = "http://127.0.0.1:8893/?embed=0"; });
await p.waitForTimeout(2500);
let f = p.frames().find((fr) => fr !== p.mainFrame());
console.log("embed=0 in frame:", await f.evaluate(() => document.documentElement.classList.contains("embed")));
await browser.close();
