// Big-move browser alerts (opt-in). Settings live in localStorage only. Alerts only work while this tab is open.
(function (root) {
  "use strict";
  const KEY = "sp_alerts_v1";
  const defaults = { on: false, price: true, ratio: true, burn: true, stake: true };
  let settings = { ...defaults };
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) settings = { ...defaults, ...s }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} };
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(KEY + "_seen") || "[]")); } catch (e) {}
  let primed = false;

  function toast(title, body) {
    let box = document.getElementById("toastBox");
    if (!box) { box = document.createElement("div"); box.id = "toastBox"; box.className = "toast-box"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<img src="assets/favicon.svg" alt="" width="22" height="22"><div><b></b><span></span></div><button type="button" aria-label="Dismiss">×</button>';
    t.querySelector("b").textContent = title;
    t.querySelector("span").textContent = body;
    t.querySelector("button").addEventListener("click", () => t.remove());
    box.appendChild(t);
    setTimeout(() => t.remove(), 12000);
  }
  function notify(title, body) {
    if ("Notification" in root && Notification.permission === "granted") {
      try { new Notification(title, { body, icon: "assets/favicon.svg", tag: title + body }); } catch (e) {}
    }
    toast(title, body);
  }
  const keyOf = (m) => m.kind + "|" + m.c + "|" + new Date(m.t).toISOString().slice(0, 13) + "|" + m.text;

  function check() {
    const M = root.SP_MORE;
    if (!M) return;
    const moves = M.bigMoves().filter((m) => !m.info && settings[m.kind] !== false);
    const fresh = moves.filter((m) => !seen.has(keyOf(m)));
    if (primed && settings.on) for (const m of fresh.slice(0, 4)) notify("LUNA vs LUNC · big move", m.text);
    for (const m of moves) seen.add(keyOf(m));
    try { localStorage.setItem(KEY + "_seen", JSON.stringify([...seen].slice(-300))); } catch (e) {}
    primed = true;
  }

  function render() {
    const host = document.getElementById("alertHost");
    if (!host) return;
    const perm = "Notification" in root ? Notification.permission : "unsupported";
    host.innerHTML = '<div class="card"><h3>Big-move alerts</h3>' +
      '<label class="alert-toggle"><input type="checkbox" id="alertOn"' + (settings.on ? " checked" : "") + '> Notify me about big moves</label>' +
      '<div class="alert-kinds">' + [["price", "±10% price move"], ["ratio", "Ratio breaks 30d high/low"], ["burn", "LUNC burn spike"], ["stake", "Staking ratio shift"]].map((k) => '<label><input type="checkbox" data-kind="' + k[0] + '"' + (settings[k[0]] ? " checked" : "") + "> " + k[1] + "</label>").join("") + "</div>" +
      '<button type="button" class="btn" id="alertTest">Test alert</button> <span class="muted small" id="alertStatus"></span>' +
      '<p class="muted small">Alerts only work while this tab is open. Browser permission: ' + perm + '. Settings are saved in this browser only.</p></div>';
    host.querySelector("#alertOn").addEventListener("change", async (ev) => {
      settings.on = ev.target.checked;
      if (settings.on && "Notification" in root && Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) {} }
      save(); render();
    });
    host.querySelectorAll("[data-kind]").forEach((el) => el.addEventListener("change", () => { settings[el.dataset.kind] = el.checked; save(); }));
    host.querySelector("#alertTest").addEventListener("click", () => notify("LUNA vs LUNC · test alert", "This is how a big-move alert looks."));
  }

  root.SP_ALERTS = { check, render };
})(typeof window !== "undefined" ? window : this);
