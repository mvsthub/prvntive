/* Medivest PPM Dashboard - filterable, data-driven. r9: adds the Closed status (new 22/12 ASIS batch).
   All figures come from ppm-data.json (fallback: ppm-data.js). Absent data renders as "-" or a note. */

let DATA = null;
const el = id => document.getElementById(id);
const nf = n => (n === null || n === undefined) ? "-" : Number(n).toLocaleString("en-MY");
const pf = n => (n === null || n === undefined) ? "-" : n.toFixed(1) + "%";
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const STATUS = [["completed","Completed"],["closed","Closed"],["open","Open"],["notDone","Not Done"],
                ["notDoneClosed","Not Done & Closed"],["cancelled","Cancelled"]];
const CLS  = ["completed","closed","open","notdone","notdoneclosed","cancelled"];
const SETTLED = ["completed","notDone","notDoneClosed"];
const BUILD = "r9";   /* visible top-right: proves which app.js the server is sending */

function cssProbe() {
  try {
    const t = document.querySelector ? document.querySelector(".track") : null;
    if (!t) return "no .track element (bars not rendered at all)";
    const cs = getComputedStyle(t);
    const h = parseFloat(cs.height) || 0;
    if (h === 0) return "0px track height (CSS or markup issue)";
    return "styled, track " + cs.height + ", fill bg " + cs.backgroundColor;
  } catch (e) { return "probe error: " + e.message; }
}

function runDiag() {
  const rows = (typeof DATA === "object" && DATA) ? DATA.rows.length : "no DATA";
  const bars = document.querySelectorAll ? document.querySelectorAll("#bars .bar-row").length : "?";
  const fills = document.querySelectorAll ? document.querySelectorAll("#bars .fill").length : "?";
  const widths = [...(document.querySelectorAll ? document.querySelectorAll("#bars .fill") : [])]
    .slice(0, 8).map(f => f.style.width).join(" ");
  const msg = "build " + BUILD + " | rows " + rows + " | bar-rows " + bars + " | fills " +
    fills + " | widths: " + (widths || "none") + " | css: " + cssProbe() +
    " | stamp: " + (el("stamp-asof") ? el("stamp-asof").textContent : "-");
  const b = el("bars");
  if (b) {
    const p = document.createElement("p"); p.className = "empty";
    p.style.background = "#fff7e6"; p.style.padding = "8px"; p.style.border = "1px solid #f3dcae";
    p.textContent = "DIAG \u2192 " + msg;
    b.insertBefore(p, b.firstChild);
  }
  return msg;
}

function showFatal(msg) {
  const n = el("scope-note");
  if (!n) return;
  n.className = "scope-note warn";
  n.innerHTML = "<strong>The dashboard hit an error and may show blanks:</strong> " + msg +
    " Check that ALL FIVE files (index.html, styles.css, app.js, ppm-data.json, ppm-data.js) on the " +
    "server are from the same latest upload, then hard-refresh (Ctrl+Shift+R).";
  const bb = el("bars");
  if (bb && !bb.querySelector(".bar-row")) {
    const p = document.createElement("p"); p.className = "empty";
    p.innerHTML = "<strong>Rendering stopped here:</strong> " + msg + " \u00b7 app.js build " + BUILD +
      " \u00b7 data rows: " + (DATA && DATA.rows ? DATA.rows.length : "not loaded");
    bb.insertBefore(p, bb.firstChild);
  }
}
window.addEventListener("error", e => {
  if (e && e.target && e.target !== window) return; /* missing favicon etc is not a render error */
  showFatal(e.message || "script failed to load");
});

async function load() {
  try {
    try {
      const r = await fetch("ppm-data.json", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      DATA = await r.json();
    } catch (err) {
      if (!window.PPM_EMBED) throw err;
      DATA = window.PPM_EMBED;
    }
    if (!DATA || !Array.isArray(DATA.rows) || !DATA.rows.length) throw new Error("ppm-data.json has no rows");
    const need = ["sel-hospital","sel-service","sel-year","sel-planner","sel-month","sel-status",
                  "kpis","bars","bars-title","bars-hint","site-chart","month-chart","site-table",
                  "scope-note","csv-note","planner-note","pending","foot-source","foot-meaning",
                  "foot-warn","stamp-asof","btn-csv","btn-reset"];
    const missing = need.filter(id => !el(id));
    if (missing.length) throw new Error("index.html is missing elements: " + missing.join(", ") +
      " (old index.html with new app.js?)");
    buildFilters(); render();
  } catch (e) {
    showFatal(e.message);
  }
}

const uniq = (k, rows) => [...new Set(rows.map(r => r[k]).filter(v => v !== null && v !== undefined))];
function fill(sel, opts) {
  sel.innerHTML = "";
  opts.forEach(o => { const op = document.createElement("option");
    op.value = o.v; op.textContent = o.t; if (o.d) op.disabled = true; sel.appendChild(op); });
}
function monthLabel(m) {
  if (m === null || m === undefined) return "not dated";
  const p = String(m).split("-");
  return (MON[Number(p[1]) - 1] || p[1]) + " " + (p[0] || "");
}

function buildFilters() {
  const rows = DATA.rows;
  const sites = uniq("site", rows).sort();
  fill(el("sel-hospital"), [{ v: "all", t: "All hospitals (" + sites.length + " in file)" }]
    .concat(sites.map(s => ({ v: s, t: s }))));

  const svcs = uniq("service", rows);
  const so = [{ v: "all", t: "All services in file" }].concat(svcs.map(s => ({ v: s, t: s })));
  (DATA.filters.services || []).filter(s => !svcs.includes(s))
    .forEach(s => so.push({ v: s, t: s + " - no data in this file", d: true }));
  fill(el("sel-service"), so);
  el("sel-service").value = svcs[0] || "all";

  const yrs = uniq("year", rows).sort((a, b) => b - a);
  fill(el("sel-year"), [{ v: "all", t: "All years" }].concat(yrs.map(y => ({ v: y, t: String(y) }))));
  el("sel-year").value = yrs.length ? String(yrs[0]) : "all";

  const withData = DATA.filters.plannerTypesWithData || uniq("plannerType", rows);
  const allTypes = (DATA.filters.plannerTypes && DATA.filters.plannerTypes.length)
    ? DATA.filters.plannerTypes : withData;
  fill(el("sel-planner"), [{ v: "all", t: "All planner types in file (PPM + Warranty PPM)" }]
    .concat(withData.map(p => ({ v: p, t: p })))
    .concat(allTypes.filter(p => withData.indexOf(p) === -1)
      .map(p => ({ v: "__none__:" + p, t: p + " - no rows in this export", d: true }))));
  el("sel-planner").value = "all";

  const ms = uniq("month", rows).map(String).sort();
  fill(el("sel-month"), [{ v: "all", t: "All months (full year)" }]
    .concat(ms.map(m => ({ v: m, t: monthLabel(m) }))));
  if (!ms.length) fill(el("sel-month"), [{ v: "all", t: "No month data in file", d: true }]);
  el("sel-month").value = "all";

  fill(el("sel-status"), [{ v: "all", t: "All statuses" }]
    .concat(STATUS.map(s => ({ v: s[0], t: s[1] }))));
}

function filtered() {
  const h = el("sel-hospital").value, s = el("sel-service").value, y = el("sel-year").value,
        p = el("sel-planner").value, m = el("sel-month").value;
  return DATA.rows.filter(r =>
    (h === "all" || r.site === h) && (s === "all" || r.service === s) &&
    (y === "all" || String(r.year) === y) && (p === "all" || r.plannerType === p) &&
    (m === "all" || String(r.month) === m));
}

function basisRows(rows) {
  if (el("sel-month").value !== "all") return rows;
  const byS = {};
  rows.forEach(r => { (byS[r.site] = byS[r.site] || []).push(r); });
  const out = [];
  Object.keys(byS).forEach(k => {
    const monthly = byS[k].filter(r => r.month);
    const annual = byS[k].filter(r => !r.month);
    out.push.apply(out, monthly.length
      ? monthly.concat(annual.filter(r => r.plannerType !== "PPM"))
      : byS[k]);
  });
  return out;
}

/* Status selects a COLUMN (rows are aggregates). Closed is its own bucket: never added
   to completed, never in the settled denominator (definition unconfirmed - AIC query). */
function agg(rows, ignoreStatus) {
  const st = ignoreStatus ? "all" : el("sel-status").value;
  const t = { completed: 0, closed: 0, open: 0, notDone: 0, notDoneClosed: 0, cancelled: 0 };
  rows.forEach(r => Object.keys(t).forEach(k => { t[k] += (r[k] || 0); }));
  if (st !== "all") {
    const picked = t[st];
    Object.keys(t).forEach(k => { t[k] = 0; });
    t[st] = picked;
  }
  t.workOrders = t.completed + t.closed + t.open + t.notDone + t.notDoneClosed + t.cancelled;
  t.settled = SETTLED.reduce((a, k) => a + t[k], 0);
  t.rate = t.settled ? (t.completed / t.settled) * 100 : null;
  return t;
}

function groupBy(rows, key) {
  const g = {};
  rows.forEach(r => { const k = (r[key] === null || r[key] === undefined) ? "__none__" : String(r[key]);
    (g[k] = g[k] || []).push(r); });
  return g;
}

function stacked(container, series, emptyMsg) {
  container.innerHTML = "";
  if (!series.length) {
    const p = document.createElement("p"); p.className = "nodata"; p.innerHTML = emptyMsg;
    container.appendChild(p); return;
  }
  const max = Math.max(...series.map(s => s.total), 1);
  const wrap = document.createElement("div"); wrap.className = "stackwrap";
  series.forEach(s => {
    const col = document.createElement("div"); col.className = "stackcol";
    const bar = document.createElement("div"); bar.className = "stackbar";
    s.segs.forEach((v, i) => {
      const h = (v / max) * 100;
      if (h <= 0) return;
      const d = document.createElement("div");
      d.className = "seg " + CLS[i];
      d.style.height = h.toFixed(2) + "%";
      d.title = s.label + " - " + STATUS[i][1] + ": " + nf(v);
      bar.appendChild(d);
    });
    const tot = document.createElement("span"); tot.className = "tot"; tot.textContent = nf(s.total);
    const lab = document.createElement("span"); lab.className = "lab"; lab.textContent = s.label;
    lab.title = s.label;
    col.appendChild(bar); col.appendChild(tot); col.appendChild(lab);
    wrap.appendChild(col);
  });
  container.appendChild(wrap);
  const lg = document.createElement("div"); lg.className = "legend";
  STATUS.forEach((s, i) => {
    const sp = document.createElement("span");
    sp.innerHTML = '<i class="seg ' + CLS[i] + '"></i>' + s[1];
    lg.appendChild(sp);
  });
  container.appendChild(lg);
}

function addNote(container, html) {
  const p = document.createElement("p"); p.className = "nodata"; p.innerHTML = html;
  container.appendChild(p);
}

function render() {
  const raw = filtered();
  const rows = basisRows(raw);
  const st = el("sel-status").value;
  const m = el("sel-month").value, y = el("sel-year").value;
  const selName = st === "all" ? "" : STATUS.find(s => s[0] === st)[1];
  el("stamp-asof").textContent = "Data as of " + (DATA.meta.generatedAsOf || DATA.meta.generatedAt || "unknown") +
    " \u00b7 build " + BUILD;
  const t = agg(rows);
  const full = agg(rows, true);

  const scope = el("scope-note"); scope.className = "scope-note";
  const all = DATA.allSitesTotal;
  const annualRows = DATA.rows.filter(r => !r.month);
  const denom = agg(annualRows, true).workOrders;
  const siteTotal = full.workOrders;
  const nSites = uniq("site", DATA.rows).length;
  const pct = denom ? (siteTotal / denom) * 100 : null;
  scope.innerHTML = "<strong>Data file:</strong> " + DATA.rows.length + " rows \u00b7 " +
    uniq("site", DATA.rows).length + " sites \u00b7 " + uniq("month", DATA.rows).length +
    " months \u00b7 app build " + BUILD + " &nbsp;|&nbsp; Matching rows: <strong>" + raw.length +
    "</strong> \u00b7 showing <strong>" + nf(siteTotal) + "</strong> work orders" +
    (st !== "all" ? " with status <strong>" + selName + "</strong> (of " + nf(full.workOrders) + " total in selection)" : "") +
    (pct !== null ? " \u00b7 <strong>" + pct.toFixed(1) + "%</strong> of the " + nf(denom) +
      " work orders for the " + nSites + " sites in this file" + (y === "all" ? " (all years)" : " in " + y) : "") + ".";
  if (m !== "all") {
    const noMonthHere = uniq("site", DATA.rows).filter(s => !DATA.rows.some(r => r.site === s && r.month));
    if (noMonthHere.length) {
      scope.className = "scope-note warn";
      scope.innerHTML += " <strong>" + monthLabel(m) + ":</strong> no rows dated to this month for " +
        noMonthHere.join(", ") + ".";
    }
  }

  const k = el("kpis"); k.innerHTML = "";
  const card = (l, v, f, cls) => { const d = document.createElement("div");
    d.className = "kpi" + (cls ? " " + cls : "");
    d.innerHTML = '<div class="k-label">' + l + '</div><div class="k-value">' + v +
      '</div><div class="k-foot">' + (f || "") + '</div>'; k.appendChild(d); };
  const full0 = agg(rows, true);
  card("Work orders", nf(t.workOrders),
    st === "all" ? "in selection" : selName + " of " + nf(full0.workOrders) + " in selection");
  const ctx = st === "all" ? "" : " \u00b7 all statuses, for context";
  card("Completed", nf(full.completed), pf(full.rate) + " of settled" + ctx, "hero");
  card("Closed", nf(full.closed), "new 22/12 status \u00b7 definition unconfirmed" + ctx, "warn");
  card("Settled", nf(full.settled), "completed + not done" + ctx);
  card("Open", nf(full.open), "not yet closed" + ctx, "warn");
  card("Not Done", nf(full.notDone), "needs action" + ctx, full.notDone ? "bad" : "ok");
  card("Not Done & Closed", nf(full.notDoneClosed), "closed, not completed" + ctx, full.notDoneClosed ? "bad" : "ok");
  card("Cancelled", nf(full.cancelled), ctx);

  const bars = el("bars"); bars.innerHTML = "";
  const bySite = groupBy(rows, "site");
  const siteList = Object.keys(bySite).filter(s => s !== "__none__")
    .map(s => ({ site: s, t: agg(bySite[s]), all: agg(bySite[s], true) }));
  el("bars-title").textContent = "Completion rate by site \u2014 settled PPM";
  el("bars-hint").innerHTML = st === "all"
    ? "completed &divide; (completed + not done + not done &amp; closed) \u00b7 Closed excluded until defined"
    : "rate always uses settled rows \u00b7 Status <strong>" + selName +
      "</strong> drives the KPI count and the stacked charts";
  const ranked = siteList.filter(o => o.all.rate !== null).sort((a, b) => b.all.rate - a.all.rate);
  if (!ranked.length) bars.innerHTML = '<p class="empty">No settled PPM rows for this selection (nothing Completed, Not Done or Not Done &amp; Closed yet). Pick a past month, or "All months".</p>';
  ranked.forEach(o => {
    const cls = o.all.rate >= 98 ? "" : (o.all.rate >= 90 ? "mid" : "low");
    const d = document.createElement("div"); d.className = "bar-row";
    d.innerHTML = '<span class="name" title="' + o.site + '">' + o.site + '</span>' +
      '<span class="track"><span class="fill ' + cls + '" style="width:' + Math.min(o.all.rate, 100) + '%"></span></span>' +
      '<span class="val">' + pf(o.all.rate) + '</span>';
    d.title = o.site + ": " + nf(o.all.completed) + " completed of " + nf(o.all.settled) + " settled";
    bars.appendChild(d);
  });
  const unrated = siteList.filter(o => o.all.rate === null);
  if (unrated.length) {
    const p = document.createElement("p"); p.className = "empty";
    p.innerHTML = "No bar (nothing settled in this selection): " + unrated.map(o => o.site).join(", ") + ".";
    bars.appendChild(p);
  }

  const siteSeries = siteList.filter(o => o.t.workOrders > 0)
    .sort((a, b) => b.t.workOrders - a.t.workOrders)
    .map(o => ({ label: o.site, total: o.t.workOrders, segs: STATUS.map(s => o.t[s[0]]) }));
  const sc = el("site-chart");
  stacked(sc, siteSeries, "No rows for this selection. " +
    (st !== "all" ? 'No site has any "' + selName + '" rows here - try "All statuses" or another month. ' : "") +
    "Check the filters above.");
  const zeroSites = siteList.filter(o => o.t.workOrders === 0);
  if (zeroSites.length && sc.querySelector(".stackwrap"))
    addNote(sc, "Zero for the selected status: " + zeroSites.map(o => o.site).join(", ") + ".");

  const byMonth = groupBy(rows, "month");
  const monthSeries = Object.keys(byMonth).filter(x => x !== "__none__").sort()
    .map(mn => { const a = agg(byMonth[mn]);
      return { label: monthLabel(mn), total: a.workOrders, segs: STATUS.map(s => a[s[0]]) }; });
  const mEl = el("month-chart");
  const residual = agg(byMonth["__none__"] || [], true).workOrders;
  stacked(mEl, monthSeries, "No target-month rows match this selection. " +
    (el("sel-planner").value.indexOf("Warranty") === 0
      ? "Warranty PPM rows in this file are annual only (no month split) - switch Planner type to PPM or set Target Month to \"All months\"."
      : "Try \"All months\"."));
  if (residual > 0 && mEl.querySelector(".stackwrap"))
    addNote(mEl, "Also in selection but not dated to a month: " + nf(residual) +
      " work orders (annual-only rows, e.g. Warranty PPM) - shown when Target Month is \"All months\".");
  if (st !== "all" && mEl.querySelector(".stackwrap"))
    addNote(mEl, "Bars show <strong>" + selName + "</strong> only, per the Status filter.");

  const tb = el("site-table").querySelector("tbody"); tb.innerHTML = "";
  if (!siteList.length) tb.innerHTML = '<tr><td colspan="9" class="note">No rows for this selection.</td></tr>';
  siteList.sort((a, b) => b.t.workOrders - a.t.workOrders).forEach(o => {
    const svc = uniq("service", rows.filter(r => r.site === o.site)).join(", ");
    const tr = document.createElement("tr");
    tr.innerHTML = "<td>" + o.site + '</td>' +
      '<td><span class="pill">' + (svc || "-") + '</span></td>' +
      '<td class="num">' + nf(o.t.workOrders) + '</td><td class="num">' + pf(o.all.rate) + '</td>' +
      '<td class="num">' + nf(o.all.completed) + '</td><td class="num">' + nf(o.all.closed) + '</td>' +
      '<td class="num">' + nf(o.all.open) + '</td>' +
      '<td class="num">' + nf(o.all.notDone + o.all.notDoneClosed) + '</td>' +
      '<td class="num">' + nf(o.all.cancelled) + '</td>';
    tb.appendChild(tr);
  });

  if (!bars.querySelector(".bar-row") && !bars.querySelector(".empty") && rows.length) {
    bars.innerHTML = '<p class="empty">No bars drawn although ' + rows.length +
      " rows matched. Rows in data file: " + DATA.rows.length + ". If fewer than expected, the " +
      "ppm-data file on this machine is an older copy - re-copy all five files together.</p>";
  }
  el("csv-note").textContent = "Download CSV exports the " + raw.length +
    " aggregate rows behind this view (site x planner type x month x status counts), not individual work orders.";
  el("foot-source").textContent = "Source: " + DATA.meta.source + " \u00b7 generated " + DATA.meta.generatedAt + ".";
  el("foot-warn").textContent = DATA.meta.warning;
  el("foot-meaning").textContent = DATA.meta.completionMeaning;
  el("planner-note").textContent = DATA.filters.plannerTypeNote || "";
  el("pending").textContent = (DATA.sitesPending && DATA.sitesPending.length)
    ? "Not yet in this file: " + DATA.sitesPending.join(", ") + "." : "";
}

function downloadCSV() {
  const rows = filtered();
  const head = ["site","service","year","plannerType","targetMonth","completed","closed","open",
                "notDone","notDoneClosed","cancelled","asOf"];
  const lines = [head.join(",")];
  rows.forEach(r => lines.push(head.map(h =>
    r[h] === null || r[h] === undefined ? "" : String(r[h])).join(",")));
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const m = el("sel-month").value, y = el("sel-year").value;
  a.download = "ppm-fems-" + y + (m !== "all" ? "-" + m : "-full-year") + ".csv";
  a.click(); URL.revokeObjectURL(a.href);
}

function init() {
  console.log("PPM dashboard build " + BUILD);
  window.PPM_DIAG = runDiag;
  ["sel-hospital","sel-service","sel-year","sel-planner","sel-month","sel-status"]
    .forEach(id => el(id).addEventListener("change", () => { try { render(); } catch (e) { showFatal(e.message); } }));
  const bc = el("btn-csv");
  if (bc) bc.addEventListener("click", downloadCSV);
  const br = el("btn-reset");
  if (br) br.addEventListener("click", () => {
    el("sel-hospital").value = "all";
    el("sel-service").value = (DATA.filters.services || ["FEMS"])[0];
    const yrs = uniq("year", DATA.rows).sort((a, b) => b - a);
    el("sel-year").value = yrs.length ? String(yrs[0]) : "all";
    el("sel-planner").value = "all"; el("sel-month").value = "all"; el("sel-status").value = "all";
    try { render(); } catch (e) { showFatal(e.message); }
  });
  load();
}
document.addEventListener("DOMContentLoaded", init);
