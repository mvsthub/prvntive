/* Medivest PPM Dashboard - r10: adds derived Work Groups pie (Mechanical/Electrical/Civil/Land/Other)
   above Site detail. r9 features kept: Closed bucket, stacked charts, diag. Data from ppm-data.json. */
let DATA = null;
const el = id => document.getElementById(id);
const nf = n => (n === null || n === undefined) ? "-" : Number(n).toLocaleString("en-MY");
const pf = n => (n === null || n === undefined) ? "-" : n.toFixed(1) + "%";
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const STATUS = [["completed","Completed"],["closed","Closed"],["open","Open"],["notDone","Not Done"],
                ["notDoneClosed","Not Done & Closed"],["cancelled","Cancelled"]];
const CLS  = ["completed","closed","open","notdone","notdoneclosed","cancelled"];
const SETTLED = ["completed","notDone","notDoneClosed"];
const BUILD = "r10";
const GNAMES = ["Mechanical","Electrical","Civil","Land","Other/unlisted"];
const GCOLS  = ["#0f9d8f","#2d6cdf","#d98c00","#1a7f5a","#9aa7b4"];

function cssProbe() {
  try {
    const t = document.querySelector(".track");
    if (!t) return "no .track (bars not rendered)";
    const cs = getComputedStyle(t);
    return "styled, track " + cs.height + ", fill bg " + cs.backgroundColor;
  } catch (e) { return "probe error: " + e.message; }
}
function runDiag() {
  const rows = (DATA && DATA.rows) ? DATA.rows.length : "no DATA";
  const g = (DATA && DATA.groups && DATA.groups.bySiteMonth) ? Object.keys(DATA.groups.bySiteMonth).length : 0;
  const msg = "build " + BUILD + " | rows " + rows + " | groups sites " + g + " | bar fills " +
    document.querySelectorAll("#bars .fill").length + " | pie paths " + document.querySelectorAll("#group-pie svg path").length +
    " | css: " + cssProbe() + " | stamp: " + el("stamp-asof").textContent;
  const b = el("bars");
  if (b) { const p = document.createElement("p"); p.className = "empty";
    p.style.cssText = "background:#fff7e6;padding:8px;border:1px solid #f3dcae";
    p.textContent = "DIAG -> " + msg; b.insertBefore(p, b.firstChild); }
  return msg;
}
function showFatal(msg) {
  const n = el("scope-note"); if (!n) return;
  n.className = "scope-note warn";
  n.innerHTML = "<strong>Dashboard error:</strong> " + msg + " Check all FIVE files are from the same upload; hard-refresh (Ctrl+Shift+R).";
}
window.addEventListener("error", e => { if (e && e.target && e.target !== window) return; showFatal(e.message || "script failed"); });

async function load() {
  try {
    try {
      const r = await fetch("ppm-data.json", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      DATA = await r.json();
    } catch (err) { if (!window.PPM_EMBED) throw err; DATA = window.PPM_EMBED; }
    if (!DATA || !Array.isArray(DATA.rows) || !DATA.rows.length) throw new Error("ppm-data.json has no rows");
    const need = ["sel-hospital","sel-service","sel-year","sel-planner","sel-month","sel-status","kpis","bars",
      "bars-title","bars-hint","site-chart","month-chart","group-pie","group-note","site-table","scope-note",
      "csv-note","planner-note","pending","foot-source","foot-meaning","foot-warn","stamp-asof","btn-csv","btn-reset"];
    const missing = need.filter(id => !el(id));
    if (missing.length) throw new Error("index.html missing elements: " + missing.join(", "));
    buildFilters(); render();
  } catch (e) { showFatal(e.message); }
}
const uniq = (k, rows) => [...new Set(rows.map(r => r[k]).filter(v => v !== null && v !== undefined))];
function fill(sel, opts) { sel.innerHTML = "";
  opts.forEach(o => { const op = document.createElement("option"); op.value = o.v; op.textContent = o.t;
    if (o.d) op.disabled = true; sel.appendChild(op); }); }
function monthLabel(m) { if (m === null || m === undefined) return "not dated";
  const p = String(m).split("-"); return (MON[Number(p[1]) - 1] || p[1]) + " " + (p[0] || ""); }
function buildFilters() {
  const rows = DATA.rows;
  fill(el("sel-hospital"), [{v:"all",t:"All hospitals (" + uniq("site",rows).length + " in file)"}]
    .concat(uniq("site",rows).sort().map(s => ({v:s,t:s}))));
  const svcs = uniq("service",rows);
  fill(el("sel-service"), [{v:"all",t:"All services in file"}].concat(svcs.map(s => ({v:s,t:s}))));
  el("sel-service").value = svcs[0] || "all";
  const yrs = uniq("year",rows).sort((a,b) => b-a);
  fill(el("sel-year"), [{v:"all",t:"All years"}].concat(yrs.map(y => ({v:y,t:String(y)}))));
  el("sel-year").value = yrs.length ? String(yrs[0]) : "all";
  const withData = DATA.filters.plannerTypesWithData || uniq("plannerType",rows);
  const allTypes = (DATA.filters.plannerTypes && DATA.filters.plannerTypes.length) ? DATA.filters.plannerTypes : withData;
  fill(el("sel-planner"), [{v:"all",t:"All planner types in file (PPM + Warranty PPM)"}]
    .concat(withData.map(p => ({v:p,t:p})))
    .concat(allTypes.filter(p => withData.indexOf(p) === -1).map(p => ({v:"__none__:"+p,t:p+" - no rows in this export",d:true}))));
  el("sel-planner").value = "all";
  const ms = uniq("month",rows).map(String).sort();
  fill(el("sel-month"), [{v:"all",t:"All months (full year)"}].concat(ms.map(m => ({v:m,t:monthLabel(m)}))));
  el("sel-month").value = "all";
  fill(el("sel-status"), [{v:"all",t:"All statuses"}].concat(STATUS.map(s => ({v:s[0],t:s[1]}))));
}
function filtered() {
  const h=el("sel-hospital").value, s=el("sel-service").value, y=el("sel-year").value,
        p=el("sel-planner").value, m=el("sel-month").value;
  return DATA.rows.filter(r => (h==="all"||r.site===h) && (s==="all"||r.service===s) &&
    (y==="all"||String(r.year)===y) && (p==="all"||r.plannerType===p) && (m==="all"||String(r.month)===m));
}
function basisRows(rows) {
  if (el("sel-month").value !== "all") return rows;
  const byS = {}; rows.forEach(r => { (byS[r.site] = byS[r.site] || []).push(r); });
  const out = [];
  Object.keys(byS).forEach(k => {
    const monthly = byS[k].filter(r => r.month), annual = byS[k].filter(r => !r.month);
    out.push.apply(out, monthly.length ? monthly.concat(annual.filter(r => r.plannerType !== "PPM")) : byS[k]);
  });
  return out;
}
function agg(rows, ignoreStatus) {
  const st = ignoreStatus ? "all" : el("sel-status").value;
  const t = {completed:0,closed:0,open:0,notDone:0,notDoneClosed:0,cancelled:0};
  rows.forEach(r => Object.keys(t).forEach(k => { t[k] += (r[k] || 0); }));
  if (st !== "all") { const picked = t[st]; Object.keys(t).forEach(k => { t[k]=0; }); t[st] = picked; }
  t.workOrders = t.completed+t.closed+t.open+t.notDone+t.notDoneClosed+t.cancelled;
  t.settled = SETTLED.reduce((a,k) => a+t[k], 0);
  t.rate = t.settled ? (t.completed/t.settled)*100 : null;
  return t;
}
function groupBy(rows,key){ const g={}; rows.forEach(r=>{ const k=(r[key]==null)?"__none__":String(r[key]); (g[k]=g[k]||[]).push(r); }); return g; }
function stacked(container, series, emptyMsg) {
  container.innerHTML = "";
  if (!series.length) { const p=document.createElement("p"); p.className="nodata"; p.innerHTML=emptyMsg; container.appendChild(p); return; }
  const max = Math.max(...series.map(s => s.total), 1);
  const wrap = document.createElement("div"); wrap.className="stackwrap";
  series.forEach(s => {
    const col=document.createElement("div"); col.className="stackcol";
    const bar=document.createElement("div"); bar.className="stackbar";
    s.segs.forEach((v,i)=>{ const h=(v/max)*100; if(h<=0) return;
      const d=document.createElement("div"); d.className="seg "+CLS[i]; d.style.height=h.toFixed(2)+"%";
      d.title=s.label+" - "+STATUS[i][1]+": "+nf(v); bar.appendChild(d); });
    const tot=document.createElement("span"); tot.className="tot"; tot.textContent=nf(s.total);
    const lab=document.createElement("span"); lab.className="lab"; lab.textContent=s.label; lab.title=s.label;
    col.appendChild(bar); col.appendChild(tot); col.appendChild(lab); wrap.appendChild(col);
  });
  container.appendChild(wrap);
  const lg=document.createElement("div"); lg.className="legend";
  STATUS.forEach((s,i)=>{ const sp=document.createElement("span"); sp.innerHTML='<i class="seg '+CLS[i]+'"></i>'+s[1]; lg.appendChild(sp); });
  container.appendChild(lg);
}
function addNote(container, html){ const p=document.createElement("p"); p.className="nodata"; p.innerHTML=html; container.appendChild(p); }
/* --- Work Groups pie (r10) --- */
function groupSelection() {
  const GG = DATA.groups && DATA.groups.bySiteMonth;
  const box = el("group-pie"), note = el("group-note");
  if (!GG) { box.innerHTML = ""; addNote(box, "No <strong>groups</strong> section in this data file - re-copy ppm-data.json and ppm-data.js from the latest refresh."); return; }
  const h = el("sel-hospital").value, m = el("sel-month").value, p = el("sel-planner").value;
  if (p === "Warranty PPM") { box.innerHTML=""; addNote(box,"Work Groups are derived from <strong>PPM</strong> rows only; Warranty PPM has no monthly asset-type breakdown in this file."); note.textContent=""; return; }
  const sites = (h === "all") ? Object.keys(GG) : [h];
  const tot = [0,0,0,0,0]; let covered = 0, missing = [];
  sites.forEach(s => {
    const t = GG[s];
    if (!t) { missing.push(s); return; }
    covered++;
    if (m === "all") { for (let i=0;i<12;i++) for (let j=0;j<5;j++) tot[j]+=t[i][j]; }
    else { const idx = Number(String(m).split("-")[1]) - 1;
      if (t[idx]) for (let j=0;j<5;j++) tot[j]+=t[idx][j]; else missing.push(s); }
  });
  const sum = tot.reduce((a,b)=>a+b,0);
  if (!sum) { box.innerHTML=""; addNote(box,"No work orders in this selection for the groups view."); note.textContent=""; return; }
  // SVG donut
  const size=230, r=86, cx=size/2, cy=size/2, ir=48;
  let a0=-Math.PI/2, paths="";
  tot.forEach((v,i)=>{ if(!v) return; const a1=a0+(v/sum)*Math.PI*2; const big=(a1-a0)>Math.PI?1:0;
    const x0=cx+r*Math.cos(a0),y0=cy+r*Math.sin(a0),x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
    const ix1=cx+ir*Math.cos(a1),iy1=cy+ir*Math.sin(a1),ix0=cx+ir*Math.cos(a0),iy0=cy+ir*Math.sin(a0);
    paths+='<path d="M'+x0.toFixed(2)+' '+y0.toFixed(2)+' A'+r+' '+r+' 0 '+big+' 1 '+x1.toFixed(2)+' '+y1.toFixed(2)+
      ' L'+ix1.toFixed(2)+' '+iy1.toFixed(2)+' A'+ir+' '+ir+' 0 '+big+' 0 '+ix0.toFixed(2)+' '+iy0.toFixed(2)+' Z" fill="'+GCOLS[i]+'"><title>'+
      GNAMES[i]+': '+nf(v)+' ('+(v/sum*100).toFixed(1)+'%)</title></path>'; a0=a1; });
  const legend = GNAMES.map((n,i)=>'<span><i style="background:'+GCOLS[i]+'"></i>'+n+
    ' &mdash; <strong>'+nf(tot[i])+'</strong> ('+(tot[i]/sum*100).toFixed(1)+'%)</span>').join("");
  box.innerHTML = '<svg viewBox="0 0 '+size+' '+size+'" width="'+size+'" height="'+size+'" role="img" aria-label="Work groups pie">'+
    paths+'<text x="'+cx+'" y="'+(cy-2)+'" text-anchor="middle" class="pie-n">'+nf(sum)+'</text>'+
    '<text x="'+cx+'" y="'+(cy+14)+'" text-anchor="middle" class="pie-s">work orders</text></svg>'+
    '<div class="legend pie-legend">'+legend+'</div>';
  note.textContent = "Derived per month from ASIS asset-type lines, grouped by the approved task mapping; pie covers " + covered +
    " of " + sites.length + " selected site(s)" + (missing.length ? " (no group data for: " + missing.join(", ") + ")" : "") +
    ". Other/unlisted = types beyond the top-10 per month." + (m!=="all" ? " Month: " + monthLabel(m) + "." : " All months summed.") +
    (el("sel-status").value!=="all" ? " Status filter does not slice this pie (groups count all statuses)." : "");
}
function render() {
  const raw = filtered();
  const rows = basisRows(raw);
  const st = el("sel-status").value;
  const m = el("sel-month").value, y = el("sel-year").value;
  const selName = st === "all" ? "" : STATUS.find(s => s[0] === st)[1];
  el("stamp-asof").textContent = "Data as of " + (DATA.meta.generatedAsOf || DATA.meta.generatedAt || "unknown") + " \u00b7 build " + BUILD;
  const full = agg(rows, true);
  const scope = el("scope-note"); scope.className = "scope-note";
  const denom = agg(DATA.rows.filter(r => !r.month), true).workOrders;
  const pct = denom ? (full.workOrders/denom)*100 : null;
  scope.innerHTML = "<strong>Data file:</strong> " + DATA.rows.length + " rows \u00b7 " + uniq("site",DATA.rows).length +
    " sites \u00b7 " + uniq("month",DATA.rows).length + " months \u00b7 app build " + BUILD +
    " \u00b7 Showing <strong>" + nf(full.workOrders) + "</strong> work orders" +
    (st!=="all" ? " with status <strong>"+selName+"</strong>" : "") +
    (pct!==null ? " \u00b7 <strong>"+pct.toFixed(1)+"%</strong> of the "+nf(denom)+" for all sites in this file"+(y==="all"?" (all years)":" in "+y):"") + ".";
  const k = el("kpis"); k.innerHTML = "";
  const card = (l,v,f,cls) => { const d=document.createElement("div"); d.className="kpi"+(cls?" "+cls:"");
    d.innerHTML='<div class="k-label">'+l+'</div><div class="k-value">'+v+'</div><div class="k-foot">'+(f||"")+'</div>'; k.appendChild(d); };
  card("Work orders", nf(full.workOrders), "in selection");
  card("Completed", nf(full.completed), pf(full.rate)+" of settled", "hero");
  card("Closed", nf(full.closed), "new status \u00b7 definition unconfirmed", "warn");
  card("Settled", nf(full.settled), "completed + not done");
  card("Open", nf(full.open), "not yet closed", "warn");
  card("Not Done", nf(full.notDone), "needs action", full.notDone?"bad":"ok");
  card("Not Done & Closed", nf(full.notDoneClosed), "closed, not completed", full.notDoneClosed?"bad":"ok");
  card("Cancelled", nf(full.cancelled), "");
  const bars = el("bars"); bars.innerHTML = "";
  const bySite = groupBy(rows, "site");
  const siteList = Object.keys(bySite).filter(s => s !== "__none__").map(s => ({site:s, t:agg(bySite[s]), all:agg(bySite[s], true)}));
  el("bars-title").textContent = "Completion rate by site \u2014 settled PPM";
  el("bars-hint").innerHTML = st === "all"
    ? "completed \u00f7 (completed + not done + not done &amp; closed) \u00b7 Closed excluded until defined"
    : "rate uses settled rows \u00b7 Status "+selName+" drives KPIs and stacked charts";
  const ranked = siteList.filter(o => o.all.rate !== null).sort((a,b) => b.all.rate - a.all.rate);
  if (!ranked.length) bars.innerHTML = '<p class="empty">No settled rows for this selection.</p>';
  ranked.forEach(o => { const cls = o.all.rate>=98?"":(o.all.rate>=90?"mid":"low");
    const d=document.createElement("div"); d.className="bar-row";
    d.innerHTML='<span class="name" title="'+o.site+'">'+o.site+'</span>'+
      '<span class="track"><span class="fill '+cls+'" style="width:'+Math.min(o.all.rate,100)+'%"></span></span>'+
      '<span class="val">'+pf(o.all.rate)+'</span>'; bars.appendChild(d); });
  const siteSeries = siteList.filter(o => o.t.workOrders > 0).sort((a,b) => b.t.workOrders - a.t.workOrders)
    .map(o => ({label:o.site, total:o.t.workOrders, segs:STATUS.map(s => o.t[s[0]])}));
  stacked(el("site-chart"), siteSeries, "No rows for this selection.");
  const byMonth = groupBy(rows, "month");
  const monthSeries = Object.keys(byMonth).filter(x => x !== "__none__").sort()
    .map(mn => { const a = agg(byMonth[mn]); return {label:monthLabel(mn), total:a.workOrders, segs:STATUS.map(s => a[s[0]])}; });
  stacked(el("month-chart"), monthSeries, "No target-month rows match. Try All months.");
  groupSelection();
  const tb = el("site-table").querySelector("tbody"); tb.innerHTML = "";
  if (!siteList.length) tb.innerHTML = '<tr><td colspan="9" class="note">No rows for this selection.</td></tr>';
  siteList.sort((a,b) => b.t.workOrders - a.t.workOrders).forEach(o => {
    const svc = uniq("service", rows.filter(r => r.site === o.site)).join(", ");
    const tr = document.createElement("tr");
    tr.innerHTML = "<td>"+o.site+"</td><td><span class='pill'>"+(svc||"-")+"</span></td><td class='num'>"+nf(o.t.workOrders)+
      "</td><td class='num'>"+pf(o.all.rate)+"</td><td class='num'>"+nf(o.all.completed)+"</td><td class='num'>"+nf(o.all.closed)+
      "</td><td class='num'>"+nf(o.all.open)+"</td><td class='num'>"+nf(o.all.notDone+o.all.notDoneClosed)+
      "</td><td class='num'>"+nf(o.all.cancelled)+"</td>"; tb.appendChild(tr); });
  el("csv-note").textContent = "CSV exports the "+raw.length+" aggregate rows behind this view, not individual work orders. Work Groups are derived (see pie note) and are included per site-month in the file, not as a CSV column.";
  el("foot-source").textContent = "Source: " + DATA.meta.source + " \u00b7 generated " + DATA.meta.generatedAt + ".";
  el("foot-warn").textContent = DATA.meta.warning + (DATA.groups && DATA.groups.driftFix ? " Groups drift-fix: " + DATA.groups.driftFix : "");
  el("foot-meaning").textContent = DATA.meta.completionMeaning;
  el("planner-note").textContent = DATA.filters.plannerTypeNote || "";
  el("pending").textContent = (DATA.sitesPending && DATA.sitesPending.length) ? "Not yet in this file: " + DATA.sitesPending.join(", ") + "." : "";
}
function downloadCSV() {
  const rows = filtered();
  const head = ["site","service","year","plannerType","targetMonth","completed","closed","open","notDone","notDoneClosed","cancelled","asOf"];
  const lines = [head.join(",")];
  rows.forEach(r => lines.push(head.map(h => (r[h]==null)?"":String(r[h])).join(",")));
  const blob = new Blob([lines.join("\r\n")], {type:"text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  const m = el("sel-month").value, y = el("sel-year").value;
  a.download = "ppm-fems-"+y+(m!=="all"?"-"+m:"-full-year")+".csv"; a.click(); URL.revokeObjectURL(a.href);
}
function init() {
  console.log("PPM dashboard build " + BUILD);
  window.PPM_DIAG = runDiag;
  ["sel-hospital","sel-service","sel-year","sel-planner","sel-month","sel-status"]
    .forEach(id => el(id).addEventListener("change", () => { try { render(); } catch (e) { showFatal(e.message); } }));
  el("btn-csv").addEventListener("click", downloadCSV);
  el("btn-reset").addEventListener("click", () => { el("sel-hospital").value="all";
    el("sel-service").value=(DATA.filters.services||["FEMS"])[0];
    const yrs=uniq("year",DATA.rows).sort((a,b)=>b-a); el("sel-year").value=yrs.length?String(yrs[0]):"all";
    el("sel-planner").value="all"; el("sel-month").value="all"; el("sel-status").value="all";
    try { render(); } catch (e) { showFatal(e.message); } });
  load();
}
document.addEventListener("DOMContentLoaded", init);
