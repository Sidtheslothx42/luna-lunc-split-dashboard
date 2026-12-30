// Chart helpers on top of Chart.js (+ zoom plugin). Times in UTC.
(function (root) {
  "use strict";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const COL = { luna: "#f2c14e", lunc: "#4f8cff", red: "#c1121f", good: "#3ecf8e", warn: "#f0a43e", muted: "#a3a8b3", grid: "rgba(255,255,255,0.06)" };
  const instances = {};

  function dayMs(d) { return Date.parse(d + "T00:00:00Z"); }
  function fmtTick(ms, spanDays) {
    const d = new Date(ms);
    if (spanDays <= 2) return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
    if (spanDays <= 120) return d.getUTCDate() + " " + MON[d.getUTCMonth()];
    return MON[d.getUTCMonth()] + " " + String(d.getUTCFullYear()).slice(2);
  }
  function fmtFull(ms, withTime) {
    const d = new Date(ms);
    const s = d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear();
    return withTime ? s + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + " UTC" : s + " UTC";
  }
  function compact(v) {
    if (v == null || !isFinite(v)) return "—";
    const a = Math.abs(v);
    if (a >= 1e12) return (v / 1e12).toFixed(2) + "T";
    if (a >= 1e9) return (v / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(1) + "K";
    if (a >= 1) return v.toFixed(2);
    if (a === 0) return "0";
    if (a >= 0.01) return v.toFixed(3);
    return v.toPrecision(3);
  }
  function priceFmt(v) {
    if (v == null || !isFinite(v)) return "—";
    if (v >= 1) return "$" + v.toFixed(2);
    if (v >= 0.01) return "$" + v.toFixed(4);
    return "$" + v.toPrecision(4);
  }

  const zoomAvailable = () => !!(root.Chart && root.Chart.registry && root.Chart.registry.plugins.get("zoom"));

  // opts: { series: [{label, color, data: [{x, y}], axis}], log, yFmt, y2Fmt, zoom, fill, tooltipFmt, spanDays }
  function line(canvasId, opts) {
    const cv = document.getElementById(canvasId);
    if (!cv || !root.Chart) return null;
    if (instances[canvasId]) { instances[canvasId].destroy(); delete instances[canvasId]; }
    const allX = [];
    opts.series.forEach((s) => s.data.forEach((p) => allX.push(p.x)));
    const spanDays = allX.length ? (Math.max.apply(null, allX) - Math.min.apply(null, allX)) / 86400e3 : 30;
    const withTime = spanDays <= 2;
    const yFmt = opts.yFmt || compact;
    const scales = {
      x: {
        type: "linear",
        ticks: { color: COL.muted, maxTicksLimit: window.innerWidth < 600 ? 5 : 8, maxRotation: 0, callback: (v) => fmtTick(v, spanDays) },
        grid: { color: COL.grid }
      },
      y: {
        type: opts.log ? "logarithmic" : "linear",
        position: "left",
        ticks: { color: opts.yColor || COL.muted, maxTicksLimit: 6, callback: (v) => yFmt(v) },
        grid: { color: COL.grid }
      }
    };
    if (opts.series.some((s) => s.axis === "y2")) {
      scales.y2 = {
        type: opts.log ? "logarithmic" : "linear",
        position: "right",
        ticks: { color: opts.y2Color || COL.muted, maxTicksLimit: 6, callback: (v) => (opts.y2Fmt || compact)(v) },
        grid: { drawOnChartArea: false }
      };
    }
    const plugins = {
      legend: { display: opts.legend !== false, labels: { color: "#c9cdd5", boxWidth: 14, font: { size: 11 } } },
      tooltip: {
        callbacks: {
          title: (it) => fmtFull(it[0].parsed.x, withTime),
          label: (c) => c.dataset.label + ": " + (opts.tooltipFmt ? opts.tooltipFmt(c.parsed.y, c) : (c.dataset.yAxisID === "y2" ? (opts.y2Fmt || compact) : yFmt)(c.parsed.y))
        }
      }
    };
    if (opts.zoom !== false && zoomAvailable()) {
      plugins.zoom = {
        pan: { enabled: true, mode: "x" },
        zoom: { wheel: { enabled: true, speed: 0.08 }, pinch: { enabled: true }, drag: { enabled: false }, mode: "x" },
        limits: { x: { minRange: 3600e3 } }
      };
    }
    const chart = new root.Chart(cv.getContext("2d"), {
      type: "line",
      data: {
        datasets: opts.series.map((s) => ({
          label: s.label, data: s.data, borderColor: s.color, backgroundColor: s.fill || s.color + "22",
          yAxisID: s.axis || "y", borderWidth: s.width || 1.8, pointRadius: 0, pointHitRadius: 8, tension: 0.15,
          fill: !!s.fill, spanGaps: true, borderDash: s.dash || undefined
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, parsing: false,
        interaction: { mode: "index", intersect: false },
        scales, plugins
      }
    });
    instances[canvasId] = chart;
    return chart;
  }

  function resetZoom(id) { const c = instances[id]; if (c && c.resetZoom) c.resetZoom(); }
  function zoomBy(id, f) { const c = instances[id]; if (c && c.zoom) c.zoom(f); }

  // Tiny inline sparkline SVG
  function spark(values, color, w, h) {
    w = w || 120; h = h || 32;
    const v = values.filter((x) => x != null && isFinite(x));
    if (v.length < 2) return "";
    const min = Math.min.apply(null, v), max = Math.max.apply(null, v);
    const pts = v.map((y, i) => ((i / (v.length - 1)) * (w - 2) + 1).toFixed(1) + "," + (h - 2 - ((y - min) / ((max - min) || 1)) * (h - 4)).toFixed(1));
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="' + color + '" stroke-width="1.6" points="' + pts.join(" ") + '"/></svg>';
  }

  root.SP_CHARTS = { line, resetZoom, zoomBy, spark, COL, compact, priceFmt, dayMs, fmtFull, zoomAvailable };
})(typeof window !== "undefined" ? window : this);
