"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const PLATS = [["instagram","Instagram"],["tiktok","TikTok"],["youtube","YouTube"],["facebook","Facebook"],["x","X"],["threads","Threads"],["pinterest","Pinterest"]];
const PLAT_NAME = Object.fromEntries(PLATS);
const ICONS = {
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  arrow: '<path d="M7 17L17 7M8 7h9v9"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  send: '<path d="M4 12l16-8-6 16-2-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M5 12l4 4 10-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  google: '<path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5a4.3 4.3 0 0 1-1.9 2.8v2.3h3A9 9 0 0 0 21 12.2zM12 21a9 9 0 0 0 6.1-2.2l-3-2.3a5.6 5.6 0 0 1-8.3-2.9H3.7v2.4A9 9 0 0 0 12 21zM6.8 13.6a5.4 5.4 0 0 1 0-3.4V7.8H3.7a9 9 0 0 0 0 8.2zM12 6.6c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9 9 0 0 0 3.7 7.8l3.1 2.4A5.4 5.4 0 0 1 12 6.6z"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  shop: '<path d="M4 9l1.5-5h13L20 9M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M4 9h16M9 20v-6h6v6"/>'
};
const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const PCOL = { instagram: "radial-gradient(circle at 30% 107%,#fdf497 0%,#fd5949 45%,#d6249f 60%,#285AEB 90%)", tiktok: "#111", youtube: "#E02424", facebook: "#1877F2", x: "#222", threads: "#333", pinterest: "#C8232C" };
const PLOGO = {
  instagram: '<rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="#fff" stroke-width="2"/><circle cx="16.8" cy="7.2" r="1.2" fill="#fff"/>',
  tiktok: '<path fill="#fff" d="M16.6 3h-3.1v11.9a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.2a5.8 5.8 0 1 0 4.9 5.7V9a7 7 0 0 0 4 1.3V7.2A4 4 0 0 1 16.6 3z"/>',
  youtube: '<path fill="#fff" d="M9.5 7.8v8.4l7-4.2z"/>',
  facebook: '<path fill="#fff" d="M13.4 21v-7.3h2.4l.4-2.9h-2.8V9c0-.8.2-1.4 1.4-1.4h1.5V5.1a19 19 0 0 0-2.2-.1c-2.2 0-3.7 1.3-3.7 3.8v2.1H8v2.9h2.4V21z"/>',
  x: '<path fill="#fff" d="M17.2 4h2.6l-5.7 6.5L20.8 20h-5.2l-4.1-5.3L6.8 20H4.2l6.1-7L4 4h5.4l3.7 4.9zm-.9 14.4h1.4L8.4 5.5H6.9z"/>',
  threads: '<text x="12" y="16.5" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="Inter,sans-serif">@</text>',
  pinterest: '<text x="12" y="17" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Georgia,serif">P</text>'
};
const LOGOS = ["instagram", "tiktok", "youtube", "facebook", "x", "threads", "pinterest"];
const pdot = k => LOGOS.includes(k) ? `<img class="pdot logo logo-${k}" src="/static/logos/${k}.png" alt="${esc(PLAT_NAME[k] || k)}" title="${esc(PLAT_NAME[k] || k)}" loading="lazy" decoding="async">`
  : `<i class="pdot" style="background:#999">${esc((PLAT_NAME[k] || k)[0])}</i>`;
const S = { me: null, shop: null, folder: null, sel: new Set(), files: [], rt: 0, q: "", view: () => {} };

/* Cache : les pages s'affichent tout de suite avec les dernières données, puis se mettent à jour en silence. */
const CACHE = new Map(), INFLIGHT = new Map();
async function api(path, opt = {}) {
  const get = !opt.method || opt.method === "GET";
  if (!get) { const d = await rawApi(path, opt); CACHE.clear(); return d; }
  const c = CACHE.get(path);
  if (c) {
    if (Date.now() - c.t > 5000 && !INFLIGHT.has(path)) {
      const rt = S.rt;
      fetchGet(path).then(d => { if (JSON.stringify(d) !== c.s && rt === S.rt) softRefresh(); }).catch(() => {});
    }
    return JSON.parse(c.s);
  }
  return fetchGet(path);
}
function fetchGet(path) {
  if (INFLIGHT.has(path)) return INFLIGHT.get(path);
  const pr = rawApi(path).then(d => { CACHE.set(path, { s: JSON.stringify(d), t: Date.now() }); return d; }).finally(() => INFLIGHT.delete(path));
  INFLIGHT.set(path, pr);
  return pr;
}
let _soft;
function softRefresh() {
  clearTimeout(_soft);
  _soft = setTimeout(() => { if (!$("#sheet").hidden || document.activeElement?.matches("input,textarea,select") && document.activeElement.id !== "q") { S.pending = true; return; } S.pending = false; const y = scrollY; S.soft = true; S.view(); setTimeout(() => { scrollTo(0, y); S.soft = false; }, 30); }, 150);
}
/* ---- temps réel : une seule connexion "long-poll" par onglet, le serveur répond dès qu'il y a du nouveau ---- */
const LIVE = p => /^\/api\/shops\/\d+\/(files|orders|invoices)|^\/api\/invoices\/\d+\/orders|^\/api\/journal|^\/api\/scheduled|^\/api\/history/.test(p);
const LV = { v: 0, on: false, fail: 0 };
async function liveSync() {
  const rt = S.rt; let changed = false;
  const paths = [...CACHE.keys()].filter(p => LIVE(p) && !INFLIGHT.has(p));
  await Promise.all(paths.map(async p => { try { const c = CACHE.get(p); const d = await fetchGet(p); if (!c || JSON.stringify(d) !== c.s) changed = true; } catch {} }));
  if (changed && rt === S.rt) { softRefresh(); refreshCounts(); }
}
async function liveLoop() {
  if (LV.on) return; LV.on = true;
  while (document.visibilityState === "visible") {
    try {
      const t0 = Date.now(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 35000);
      const r = await fetch("/api/live?v=" + LV.v, { headers: { "X-NH": "1" }, signal: ctl.signal, cache: "no-store" });
      clearTimeout(to);
      if (r.status === 401) { location.reload(); break; }
      if (!r.ok) throw new Error(r.status);
      const { v } = await r.json(); LV.fail = 0;
      const same = v === LV.v;
      if (LV.v && !same) await liveSync();
      LV.v = v;
      if (same && Date.now() - t0 < 1000) await new Promise(r => setTimeout(r, 3000)); /* garde-fou anti-boucle */
    } catch { LV.fail++; await new Promise(r => setTimeout(r, Math.min(30000, 1500 * 2 ** Math.min(LV.fail, 5)))); }
  }
  LV.on = false;
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { liveSync(); liveLoop(); } });
window.addEventListener("online", () => { LV.fail = 0; liveSync(); liveLoop(); });
setTimeout(liveLoop, 1500);
function reload() { CACHE.clear(); S.view(); refreshCounts(); }
/* si le serveur redémarre (mise à jour), on réessaie quelques secondes au lieu d'afficher une erreur */
async function rawApi(path, opt = {}, tries = 0) {
  const retry = () => new Promise(r => setTimeout(r, 1500)).then(() => rawApi(path, opt, tries + 1));
  const get = !opt.method || opt.method === "GET";
  let r;
  const o = { ...opt, headers: { "X-NH": "1" } };
  if (opt.json) { o.body = JSON.stringify(opt.json); o.headers["Content-Type"] = "application/json"; delete o.json; }
  try { r = await fetch(path, o); }
  catch (e) { if (get && tries < 8) return retry(); throw new Error("Connexion perdue, réessaie."); }
  if ([502, 503, 504].includes(r.status) && get && tries < 8) return retry();
  return rawApiParse(r);
}
async function rawApiParse(r) {
  if (r.status === 401) { location.reload(); throw new Error("non connecté"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error || ("Erreur " + r.status));
  return d;
}
function toast(msg, bad) { const t = $("#toast"); t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, bad ? 6000 : 3000); }
function fmtDate(s) { if (!s) return ""; const d = new Date(s); if (isNaN(d)) return esc(s); return d.toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
function fmtSize(b) { b = +b || 0; return b > 1e9 ? (b / 1e9).toFixed(1) + " Go" : b > 1e6 ? (b / 1e6).toFixed(1) + " Mo" : Math.round(b / 1e3) + " Ko"; }
/* Upload-Post renvoie ses dates en UTC sans le préciser : on les lit en UTC pour afficher l'heure de Paris */
const utcDate = s => new Date(typeof s === "string" && !/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s.replace(" ", "T") + "Z" : s);
const isVideo = f => (f.mimeType || "").startsWith("video/");
const isImage = f => (f.mimeType || "").startsWith("image/");
const isFolder = f => f.mimeType === "application/vnd.google-apps.folder";
function arr(x) { if (Array.isArray(x)) return x; if (!x || typeof x !== "object") return []; for (const k of ["scheduled_posts","jobs","posts","history","data","items","results"]) if (Array.isArray(x[k])) return x[k]; return []; }

/* ---------- shell ---------- */
async function boot() {
  try { S.me = await api("/api/me"); } catch (e) { $("#view").innerHTML = `<div class="card">${esc(e.message)}</div>`; return; }
  S.whoName = WHO_NAME(S.me.who);
  const saved = (() => { try { return +localStorage.getItem("nh_shop"); } catch { return 0; } })();
  S.shop = S.me.shops.find(s => s.id === saved) || S.me.shops[0];
  fillShops();
  document.addEventListener("click", e => { if (!e.target.closest("#acctMenu,.acct-btn,.acct-mini,.cr-pick")) $("#acctMenu").hidden = true; });
  new MutationObserver(() => { if ($("#acctMenu").hidden) document.querySelectorAll("[aria-expanded=true]").forEach(b => b.setAttribute("aria-expanded", "false")); }).observe($("#acctMenu"), { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("hashchange", route);
  document.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });
  route();
  refreshCounts();
}
async function refreshCounts() {
  try {
    const d = await api("/api/scheduled"); const jobs = arr(d.upload_post); S.planned = jobs.length;
    const ids = new Set(jobs.map(j => String(j.job_id || j.id)));
    S.plannedIds = d.local.filter(p => ids.has(String(p.job_id))).flatMap(p => { try { return JSON.parse(p.file_ids); } catch { return []; } }).slice(0, 3);
  } catch { S.planned = null; S.plannedIds = []; }
  drawStack("sPlan", (S.plannedIds || []).map(thumbDot), S.planned);
  const b = $("#bPlan"); if (b) { b.hidden = !S.planned; b.textContent = S.planned > 9 ? "+9" : (S.planned || ""); }
  const k = $("#kPlan"); if (k) k.textContent = S.planned ?? "–";
}
const SB_COL = ["#E0428F", "#F5C518", "#4F7CF7", "#2FB57A", "#8E5CF0", "#F0783C"];
const initials = n => (n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const shopBadge = sh => `<i class="sb" style="background:${SB_COL[(sh.id - 1) % SB_COL.length]};color:${(sh.id - 1) % SB_COL.length === 1 ? "#3a2c00" : "#fff"}">${esc(initials(sh.name))}</i>`;
function fillShops() {
  const ln = $("#logoName"); if (ln) ln.textContent = S.shop.name;
  const mn = $("#meName"); if (mn) mn.textContent = S.whoName || "";
  const ma = $("#meAv"); if (ma) ma.textContent = initials(S.whoName);
  const lb = $("#logoSb"); if (lb) lb.innerHTML = shopBadge(S.shop);
  document.querySelectorAll(".acct-mini").forEach(el => el.innerHTML = shopBadge(S.shop));
}
function toggleMenu(e, btn) {
  e.stopPropagation();
  const m = $("#acctMenu");
  const mode = btn.classList.contains("logo-btn") ? "shop" : btn.classList.contains("acct-btn") ? "me" : "all";
  if (!m.hidden && m.dataset.mode === mode && !m.dataset.for) { m.hidden = true; return; }
  m.dataset.for = ""; m.dataset.mode = mode; m.style.maxHeight = ""; m.style.overflowY = "";
  const shops = S.me.shops.map(sh => `<button role="menuitem" class="mi ${sh.id === S.shop.id ? "cur" : ""}" onclick="setShop(${sh.id});$('#acctMenu').hidden=true">${shopBadge(sh)}<span>${esc(sh.name)}</span>${sh.id === S.shop.id ? ic("check") : ""}</button>`).join("") +
    `<button role="menuitem" class="mi" onclick="$('#acctMenu').hidden=true;location.hash='#comptes';setTimeout(newShop,300)"><span class="mi-ic">${ic("plus")}</span><span>Ajouter une boutique</span></button>`;
  const me = `<div class="mi user"><span class="avatar">${esc(initials(S.whoName))}</span><span><b>${esc(S.whoName)}</b><small>Accès privé</small></span></div>
${innerWidth < 760 ? `<a role="menuitem" class="mi" href="#comptes" onclick="$('#acctMenu').hidden=true"><span class="mi-ic">${ic("link")}</span><span>Réseaux sociaux</span></a>
     <a role="menuitem" class="mi" href="#factures" onclick="$('#acctMenu').hidden=true"><span class="mi-ic">${ic("receipt")}</span><span>Factures</span></a>
     <a role="menuitem" class="mi" href="#reglages" onclick="$('#acctMenu').hidden=true"><span class="mi-ic">${ic("edit")}</span><span>Réglages</span></a>` : ""}
     <a role="menuitem" class="mi" href="#reglages" onclick="$('#acctMenu').hidden=true"><span class="mi-ic">${ic("edit")}</span><span>Mon code d'accès</span></a>
     <a role="menuitem" class="mi" href="/logout"><span class="mi-ic">${ic("ext")}</span><span>Se déconnecter</span></a>`;
  document.querySelectorAll(".logo-btn,.acct-btn").forEach(b => b.setAttribute("aria-expanded", b === btn));
  m.innerHTML = mode === "shop" ? shops : mode === "me" ? me : shops + "<hr>" + me;
  m.hidden = false;
  const r = btn.getBoundingClientRect(), mob = innerWidth < 760;
  m.style.left = mob ? "auto" : r.left + "px";
  m.style.right = mob ? "16px" : "auto";
  m.style.width = mob ? "min(300px, calc(100vw - 32px))" : Math.max(r.width, 260) + "px";
  const below = mob || btn.classList.contains("logo-btn");
  m.style.top = below ? (r.bottom + 8) + "px" : Math.max(12, r.top - m.offsetHeight - 8) + "px";
}
function setShop(id) { S.inv = null; S.olist = []; S.shop = S.me.shops.find(s => s.id === id); S.folder = null; S.q = ""; clearSel(); try { localStorage.setItem("nh_shop", id); } catch {} fillShops(); route(); }
function route() {
  const v = (location.hash || "#bibliotheque").slice(1);
  const isCr = CR_VIEWS.includes(v);
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.dataset.v === v || (a.dataset.group === "cr" && isCr)));
  document.querySelectorAll("#mtab a").forEach(a => a.classList.toggle("on", a.dataset.v === v));
  $("#mtabPlus")?.classList.toggle("on", isCr);
  $("#crSub")?.classList.toggle("open", isCr);
  if (v !== "bibliotheque") $("#selbar").hidden = true;
  if (v !== "factures") S.inv = null;
  if (!isCr) S.cr = null;
  S.rt++; S.view = { bibliotheque: viewLibrary, planning: viewPlanning, publie: viewPublished, comptes: viewAccounts, reglages: viewSettings, commandes: viewOrders, factures: viewInvoices, creatives: viewCreatives, multivers: viewCreatives, "mes-creas": viewCreatives }[v] || viewLibrary;
  $("#view").classList.toggle("fit", v === "planning");
  S.view();
  window.scrollTo(0, 0);
  const vw = $("#view"); vw.classList.remove("enter"); void vw.offsetWidth; vw.classList.add("enter");
}
function head(title, sub, actions = "", search = false) {
  return `<div class="mobile-top"><span class="l"><span class="brand-mark sm">N</span>Nacrela Studio</span>
      <button class="acct-mini" aria-label="Boutique et compte" onclick="toggleMenu(event,this)">${shopBadge(S.shop)}</button></div>
    <div class="topbar">${search ? `<div class="search">${ic("search")}<input id="q" type="search" placeholder="Rechercher…" autocomplete="off"></div>` : ""}
      <div class="row">${actions}</div></div>
    <div class="head"><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>`;
}
function render(html) { $("#view").innerHTML = html; fillShops(); }
const thumbDot = id => `<i class="sth" style="background-image:url('/api/thumb/${esc(id)}')"></i>`;
function drawStack(id, items, total) {
  const el = document.getElementById(id); if (!el) return;
  const max = id === "sNet" ? 4 : 3; const shown = items.slice(0, max);
  el.innerHTML = shown.join("") + (total > shown.length && shown.length ? `<i class="sth more">+${total - shown.length}</i>` : "");
}
const emptyBox = (icon, txt, extra = "") => `<div class="empty"><span class="circle">${ic(icon, "xl")}</span><p>${txt}</p>${extra}</div>`;

/* ---------- Bibliothèque ---------- */
async function viewLibrary() {
  render(head("Bibliothèque", "",
    `<button class="btn icon" onclick="reload()" aria-label="Actualiser">${ic("refresh")}</button><label class="btn primary" style="margin:0">${ic("plus")}<span class="lbl">Importer</span><input type="file" class="fileIn" multiple accept="video/*,image/*" hidden></label>`, true) +
    `<div class="hero"><div class="hero-l"><h2>Tes créas, prêtes à partir.</h2><p>Choisis une vidéo, les réseaux et l'heure. Le reste part tout seul.</p></div><div class="hero-n" id="heroNotif"></div><div class="hero-w" id="heroWeek"></div></div>
     <div class="kpis">
       <div class="kpi"><span class="stack" id="sVid"></span><span class="circle">${ic("video")}</span><b id="kVid">–</b><span>Vidéos</span></div>
       <div class="kpi"><span class="stack" id="sImg"></span><span class="circle">${ic("image")}</span><b id="kImg">–</b><span>Photos</span></div>
       <a class="kpi" href="#planning"><span class="stack" id="sPlan"></span><span class="circle">${ic("calendar")}</span><b id="kPlan">${S.planned ?? "–"}</b><span>Planifiées</span></a>
       <a class="kpi" href="#comptes"><span class="stack" id="sNet"></span><span class="circle">${ic("link")}</span><b id="kNet">–</b><span>Réseaux connectés</span></a>
     </div>
     <div id="homeShop"></div>
     <div class="lib-h"><div class="lib-t"><h3>Créatives</h3><span class="lib-n" id="cnt"></span></div>
       <label class="btn primary up-btn" id="drop"><input type="file" class="fileIn" multiple accept="video/*,image/*" hidden>${ic("upload")}<span class="d-desk">Ajouter des vidéos</span><span class="d-mob">Ajouter</span></label></div>
     <div class="crumbs" id="crumbs"></div><div id="upState"></div>
     <div id="lib"><div class="grid">${'<div class="skel" style="aspect-ratio:9/14"></div>'.repeat(4)}</div></div>`);
  document.querySelectorAll(".fileIn").forEach(i => i.onchange = e => uploadFiles(e.target.files));
  $("#q").value = S.q;
  $("#q").oninput = e => { S.q = e.target.value; drawLib(); };
  connectedPlatforms().then(c => { const k = $("#kNet"); if (k) k.textContent = c ? c.length : "–"; drawStack("sNet", (c || []).map(pdot), (c || []).length); });
  drawStack("sPlan", (S.plannedIds || []).map(thumbDot), S.planned);
  drawHeroWeek(); loadEvents().then(drawHeroWeek); drawHomeShop();
  try {
    const d = await api(`/api/shops/${S.shop.id}/files` + (S.folder ? `?folder=${encodeURIComponent(S.folder)}` : ""));
    S.files = d.files;
    $("#crumbs").innerHTML = d.path.length ? [`<button onclick="openFolder(null)">Toutes les créas</button>`].concat(d.path.map(p => `<button onclick="openFolder('${esc(p.id)}')">${esc(p.name)}</button>`)).join("") : "";
    $("#kVid").textContent = d.files.filter(isVideo).length;
    $("#kImg").textContent = d.files.filter(isImage).length;
    const recent = l => [...l].sort((a, b) => (b.createdTime || "").localeCompare(a.createdTime || ""));
    const vids = recent(d.files.filter(isVideo)), imgs = recent(d.files.filter(isImage));
    drawStack("sVid", vids.slice(0, 3).map(f => thumbDot(f.id)), vids.length);
    drawStack("sImg", imgs.slice(0, 3).map(f => thumbDot(f.id)), imgs.length);
    drawLib();
    drawNotifs();
  } catch (e) { drawNotifs(); $("#lib").innerHTML = emptyBox("x", "Impossible de lire le Drive : " + esc(e.message)); }
}
function drawLib() {
  const q = (S.q || "").toLowerCase().trim();
  const list = S.files.filter(f => !q || f.name.toLowerCase().includes(q));
  { const n = list.filter(f => !isFolder(f)).length; $("#cnt").textContent = n; }
  if (!list.length) { $("#lib").innerHTML = q ? emptyBox("search", "Aucune créa ne correspond.") : emptyBox("sparkle", "Aucune créa ici pour l'instant.<br>Importe une vidéo ou dépose-la dans le Drive."); return; }
  const sorted = [...list].sort((a, b) => (b.createdTime || "").localeCompare(a.createdTime || ""));
  const dirs = sorted.filter(isFolder), files = sorted.filter(f => !isFolder(f));
  $("#lib").innerHTML = (dirs.length ? `<div class="dirs">${dirs.map(f => `<button class="dir" onclick="openFolder('${esc(f.id)}')">${ic("folder")}<span>${esc(f.name)}</span></button>`).join("")}</div>` : "")
    + (files.length ? `<div class="grid">${files.map(tile).join("")}</div>` : emptyBox("sparkle", "Aucune créa dans ce dossier."));
  updateSel();
}
function tile(f) {
  if (isFolder(f)) return `<button class="tile folder" onclick="openFolder('${esc(f.id)}')"><div class="th">${ic("folder", "lg")}</div><div class="nm">${esc(f.name)}</div><div class="dt">Dossier</div></button>`;
  const dur = f.videoMediaMetadata?.durationMillis ? Math.round(f.videoMediaMetadata.durationMillis / 1000) + " s" : "";
  const d = f.createdTime ? new Date(f.createdTime).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
  return `<div class="tile ${S.sel.has(f.id) ? "sel" : ""}" data-id="${esc(f.id)}" role="button" tabindex="0" onclick="openFile('${esc(f.id)}')" onkeydown="if(event.key==='Enter')openFile('${esc(f.id)}')">
    <button class="chk" aria-label="Sélectionner" onclick="event.stopPropagation();toggleSel('${esc(f.id)}')">${ic(S.sel.has(f.id) ? "check" : "plus")}</button>
    <div class="th" style="${f.thumbnailLink ? `background-image:url('/api/thumb/${esc(f.id)}')` : ""}">${f.thumbnailLink ? "" : ic(isVideo(f) ? "video" : "image", "lg")}
      <span class="kind">${ic(isVideo(f) ? "video" : "image")}${isVideo(f) ? "Vidéo" + (dur ? " · " + dur : "") : isImage(f) ? "Photo" : "Fichier"}</span></div>
    <div class="nm">${esc(f.name)}</div><div class="dt">${d} · ${esc(addedBy(f))}</div></div>`;
}
function openFolder(id) { S.folder = id; S.q = ""; clearSel(); S.rt++; viewLibrary(); scrollTo(0, 0); }
function updateSel() { const b = $("#selbar"); b.hidden = !S.sel.size || (location.hash && location.hash !== "#bibliotheque"); $("#selTxt").textContent = `${S.sel.size} sélectionnée(s)`; }
function clearSel() { S.sel.clear(); document.querySelectorAll(".tile.sel").forEach(t => { t.classList.remove("sel"); const c = t.querySelector(".chk"); if (c) c.innerHTML = ic("plus"); }); updateSel(); }
function toggleSel(id) {
  S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
  const t = document.querySelector(`.tile[data-id="${id}"]`);
  if (t) { t.classList.toggle("sel", S.sel.has(id)); t.querySelector(".chk").innerHTML = ic(S.sel.has(id) ? "check" : "plus"); }
  updateSel();
}

async function uploadFiles(list) {
  if (!list || !list.length) return;
  const st = $("#upState"), files = [...list];
  const total = files.reduce((a, f) => a + f.size, 0);
  st.innerHTML = `<div class="up"><span class="up-ic">${ic(files.some(f => f.type.startsWith("video/")) ? "video" : "image")}</span>
    <span class="up-b"><b>${files.length > 1 ? files.length + " fichiers" : esc(files[0].name)}</b><small id="upTxt">${fmtSize(total)} · préparation…</small><span class="prog"><i id="upBar"></i></span></span><em id="upPct">0 %</em></div>`;
  const fd = new FormData();
  if (S.folder) fd.append("folder", S.folder);
  files.forEach(f => fd.append("files", f, f.name));
  const xhr = new XMLHttpRequest();
  xhr.open("POST", `/api/shops/${S.shop.id}/upload`);
  xhr.setRequestHeader("X-NH", "1");
  xhr.upload.onprogress = e => { if (!e.lengthComputable) return; const p = Math.round(e.loaded / e.total * 100);
    $("#upBar").style.width = p + "%"; $("#upPct").textContent = p + " %";
    $("#upTxt").textContent = p >= 100 ? "Envoi vers le Drive…" : `${fmtSize(e.loaded)} sur ${fmtSize(e.total)}`; };
  xhr.onload = () => {
    let d = {}; try { d = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status >= 300 || d.error) { st.innerHTML = `<div class="up err-box"><span class="up-ic">${ic("x")}</span><span class="up-b"><b>L'envoi n'a pas marché</b><small>${esc(d.error || "Erreur " + xhr.status)}</small></span>${String(d.error || "").includes("Google") || String(d.error || "").includes("invalid_grant") ? `<a class="btn sm" href="#reglages">Connecter Google</a>` : `<button class="btn sm" onclick="$('#upState').innerHTML=''">OK</button>`}</div>`; return; }
    toast(`${d.uploaded.length} créa(s) ajoutée(s) au Drive ✓`); CACHE.clear(); viewLibrary();
  };
  xhr.onerror = () => st.innerHTML = `<div class="up err-box"><span class="up-ic">${ic("x")}</span><span class="up-b"><b>Connexion perdue pendant l'envoi</b><small>Réessaie avec une bonne connexion.</small></span></div>`;
  xhr.send(fd);
}
/* glisser-déposer n'importe où sur la page */
/* glisser des fichiers n'importe où sur la Bibliothèque */
const dropOv = () => $("#dropOv") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "dropOv", innerHTML: `<div><span>${ic("upload")}</span><b>Lâche pour ajouter au Drive</b></div>` }));
window.addEventListener("dragover", e => { if ($("#drop") && [...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); dropOv().classList.add("on"); } });
window.addEventListener("dragleave", e => { if (!e.relatedTarget) $("#dropOv")?.classList.remove("on"); });
window.addEventListener("drop", e => { $("#dropOv")?.classList.remove("on"); if (e.dataTransfer?.files?.length) { e.preventDefault(); if ($("#drop")) uploadFiles(e.dataTransfer.files); } });
function openSheet(html, cls = "") { $(".sheet-card").className = "sheet-card " + cls; $("#sheet-body").innerHTML = html; $("#sheet").hidden = false; document.body.style.overflow = "hidden"; }
function closeSheet() { $("#sheet").hidden = true; document.body.style.overflow = ""; $("#sheet-body").innerHTML = ""; if (S.pending) softRefresh(); }
function openFile(id) {
  const f = S.files.find(x => x.id === id); if (!f) return;
  const dur = f.videoMediaMetadata?.durationMillis ? Math.round(f.videoMediaMetadata.durationMillis / 1000) : 0;
  const media = isVideo(f) ? `<video src="/api/media/${esc(id)}" ${f.thumbnailLink ? `poster="/api/thumb/${esc(id)}"` : ""} controls playsinline preload="metadata"></video>`
    : isImage(f) ? `<img src="/api/media/${esc(id)}" alt="${esc(f.name)}">` : `<div class="fx-none">${ic("image", "lg")}</div>`;
  const by = addedBy(f), d = f.createdTime ? new Date(f.createdTime) : null;
  const row = (icon, label, act, extra = "") => `<button class="fx-row ${extra}" onclick="${act}"><span class="fx-ri">${ic(icon)}</span><span>${label}</span>${extra.includes("danger") ? "" : ic("right")}</button>`;
  openSheet(`<div class="fx">
    <div class="fx-media">${media}</div>
    <div class="fx-side">
      <h2 id="sheet-title" class="fx-t">${esc(f.name.replace(/\.[a-z0-9]{2,4}$/i, ""))}</h2>
      <div class="fx-meta">
        <span>${ic(isVideo(f) ? "video" : "image")}${isVideo(f) ? "Vidéo" + (dur ? ` · ${dur >= 60 ? Math.floor(dur / 60) + " min " + String(dur % 60).padStart(2, "0") : dur + " s"}` : "") : "Photo"}</span>
        <span>${fmtSize(f.size)}</span>
        ${d ? `<span>${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · ${hm(d)}</span>` : ""}
      </div>
      <div class="fx-by"><span class="avatar">${esc(initials(by))}</span><span>Ajoutée par <b>${esc(by)}</b></span></div>
      <button class="btn primary fx-go" onclick="openPublish(['${esc(id)}'])">${ic("send")} Publier ou planifier</button>
      <div class="fx-list">
        ${row(S.sel.has(id) ? "x" : "plus", S.sel.has(id) ? "Retirer de la sélection" : "Ajouter à la sélection", `toggleSel('${esc(id)}');closeSheet()`)}
        ${row("edit", "Renommer", `renameFile('${esc(id)}')`)}
        ${f.webViewLink ? `<a class="fx-row" href="${esc(f.webViewLink)}" target="_blank" rel="noopener"><span class="fx-ri">${ic("ext")}</span><span>Ouvrir dans Google Drive</span>${ic("right")}</a>` : ""}
        ${row("trash", "Supprimer", `deleteFile('${esc(id)}',this)`, "danger")}
      </div>
      <div id="renameBox"></div>
    </div></div>`, "wide");
}
function addedBy(f) {
  const w = f.appProperties?.nh_who || S.upBy?.[f.name]; if (w) return WHO_NAME(w);
  const o = f.owners?.[0]; return (o && (PEOPLE[o.emailAddress] || o.displayName)) || "inconnu";
}
async function deleteFile(id, btn) {
  if (btn.dataset.ok !== "1") { btn.dataset.ok = "1"; btn.classList.remove("icon"); btn.classList.add("armed"); btn.innerHTML = btn.classList.contains("fx-row") ? `<span class="fx-ri">${ic("trash")}</span><span>Toucher encore pour supprimer du Drive</span>` : `${ic("trash")} Supprimer du Drive ?`; setTimeout(() => { if (btn.isConnected && btn.dataset.ok === "1" && !btn.disabled) { btn.dataset.ok = ""; btn.classList.remove("armed"); if (btn.classList.contains("fx-row")) btn.innerHTML = `<span class="fx-ri">${ic("trash")}</span><span>Supprimer</span>`; } }, 4000); return; }
  btn.disabled = true;
  try {
    const r = await api(`/api/files/${id}/delete`, { method: "POST", json: { shop_id: S.shop.id, folder: S.folder || "" } });
    toast(r.how === "corbeille" ? "Créa supprimée (corbeille Drive, 30 jours)" : "Créa retirée du dossier");
    S.sel.delete(id); closeSheet(); viewLibrary();
  } catch (e) { toast(e.message, true); btn.disabled = false; }
}
function renameFile(id) {
  const f = S.files.find(x => x.id === id);
  $("#renameBox").innerHTML = `<div class="fx-rn"><input id="rn" value="${esc(f.name)}" aria-label="Nouveau nom"><button class="btn primary sm" id="rnGo">OK</button></div>`;
  const rn = $("#rn"); rn.focus(); const dot = f.name.lastIndexOf("."); rn.setSelectionRange(0, dot > 0 ? dot : f.name.length);
  rn.onkeydown = e => { if (e.key === "Enter") $("#rnGo").click(); };
  $("#rnGo").onclick = async () => { try { await api(`/api/files/${id}/rename`, { method: "POST", json: { name: $("#rn").value } }); toast("Renommé"); closeSheet(); viewLibrary(); } catch (e) { toast(e.message, true); } };
}

/* ---------- Publier ---------- */
let CONNECTED = null;
async function connectedPlatforms() {
  try { const d = await api(`/api/shops/${S.shop.id}/accounts`); CONNECTED = Object.keys(d.profile?.social_accounts || {}).filter(k => d.profile.social_accounts[k]); } catch { CONNECTED = null; }
  return CONNECTED;
}
async function openPublish(ids) {
  const files = ids.map(id => S.files.find(f => f.id === id)).filter(Boolean);
  if (!files.length) return;
  if (files.some(isVideo) && files.length > 1) { toast("Une seule vidéo par publication. Pour plusieurs photos, c'est un carrousel.", true); return; }
  const now = new Date(Date.now() + 3600e3); now.setMinutes(0, 0, 0);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  openSheet(`<h2 id="sheet-title">Publier ${files.length > 1 ? files.length + " photos" : "la créa"}</h2>
    <p class="tiny muted" style="word-break:break-word">${files.map(f => esc(f.name)).join(" · ")}</p>
    <label>Réseaux</label><div class="plats" id="plats">${PLATS.map(([k, n]) => `<label data-p="${k}"><input type="checkbox" value="${k}">${pdot(k)} ${n}</label>`).join("")}</div>
    <p class="tiny muted" id="platHint"></p>
    <label for="cap">Texte (légende)</label><textarea id="cap" placeholder="Ta légende, hashtags…"></textarea>
    <details style="margin-top:10px"><summary class="tiny">Texte différent par réseau, titre YouTube…</summary>
      ${PLATS.map(([k, n]) => `<label for="t_${k}">${n}${k === "youtube" ? " (titre · publié en Short)" : ""}</label><input id="t_${k}" placeholder="Vide = légende par défaut">`).join("")}
      <label for="ytd">Description YouTube</label><textarea id="ytd"></textarea>
      <label for="fc">Premier commentaire</label><input id="fc">
    </details>
    <label>Quand</label>
    <div class="seg"><label><input type="radio" name="when" value="later" checked>${ic("calendar")}&nbsp;Planifier</label><label><input type="radio" name="when" value="now">${ic("send")}&nbsp;Maintenant</label></div>
    <input type="datetime-local" id="at" value="${local}" style="margin-top:8px">
    <p class="tiny muted" id="tzHint">Heure de Paris / Berlin.</p>
    <div id="recap"></div>
    <div class="row" style="margin-top:18px"><button class="btn primary" id="goRecap" style="flex:1">Vérifier →</button><button class="btn" data-close>Annuler</button></div>`);
  document.querySelectorAll("input[name=when]").forEach(r => r.onchange = () => { const now = document.querySelector("input[name=when]:checked").value === "now"; $("#at").hidden = now; $("#tzHint").hidden = now; });
  connectedPlatforms().then(c => {
    if (!c) return;
    document.querySelectorAll("#plats label").forEach(l => { const on = c.includes(l.dataset.p); l.classList.toggle("off", !on); if (!on) l.title = "Compte pas encore connecté"; else l.querySelector("input").checked = true; });
    $("#platHint").textContent = "Grisé = compte pas encore connecté (onglet Comptes).";
  });
  $("#goRecap").onclick = () => {
    const platforms = [...document.querySelectorAll("#plats input:checked")].map(i => i.value);
    const when = document.querySelector("input[name=when]:checked").value;
    const titles = Object.fromEntries(PLATS.map(([k]) => [k, $("#t_" + k).value.trim()]).filter(([, v]) => v));
    const body = { shop_id: S.shop.id, file_ids: files.map(f => f.id), platforms, caption: $("#cap").value.trim(), titles,
      youtube_description: $("#ytd").value.trim(), first_comment: $("#fc").value.trim(),
      scheduled_at: when === "later" ? $("#at").value : "", timezone: S.me.timezone };
    if (!platforms.length) return toast("Choisis au moins un réseau", true);
    if (platforms.includes("youtube") && !(titles.youtube || body.caption)) return toast("YouTube a besoin d'un titre", true);
    if (body.scheduled_at && new Date(body.scheduled_at) < new Date()) return toast("L'heure est déjà passée", true);
    $("#recap").innerHTML = `<div class="help" style="margin:14px 0 0"><b>Récap</b><br>
      ${files.length} fichier(s) · ${platforms.map(p => PLAT_NAME[p]).join(", ")}<br>
      ${body.scheduled_at ? "Planifié le " + fmtDate(body.scheduled_at) : "<b>Publié tout de suite</b>"} · shop ${esc(S.shop.name)}<br>
      <span class="muted">${esc(body.caption || "(pas de légende)").slice(0, 200)}</span></div>`;
    const b = $("#goRecap"); b.textContent = body.scheduled_at ? "Confirmer la planification" : "Confirmer et publier";
    b.onclick = async () => {
      b.disabled = true; b.textContent = "Envoi… (ça peut prendre 1 min)";
      try { const r = await api("/api/publish", { method: "POST", json: body }); toast(body.scheduled_at ? "Planifié ✓" : "Envoyé ✓"); clearSel(); closeSheet(); refreshCounts(); location.hash = body.scheduled_at ? "#planning" : "#publie"; }
      catch (e) { b.disabled = false; b.textContent = "Réessayer"; toast(e.message, true); }
    };
  };
}

/* ---------- Planning ---------- */
function postRow(p, extra = "") {
  const plats = p.platforms ? (typeof p.platforms === "string" ? (() => { try { return JSON.parse(p.platforms); } catch { return [p.platforms]; } })() : p.platforms) : [];
  const names = p.file_names ? (() => { try { return JSON.parse(p.file_names).join(", "); } catch { return p.file_names; } })() : (p.title || p.video_title || "");
  const ds = p.scheduled_date || p.scheduled_at || p.created_at || p.ts; const d = ds ? (p.scheduled_date || p.created_at ? utcDate(ds) : new Date(ds)) : null; const ok = d && !isNaN(d);
  return `<div class="item"><div class="when">${ok ? `<b>${d.getDate()}</b><span>${d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}</span>` : ic("clock")}</div><div class="body">
    <div class="t">${esc(names || "Publication")}</div>
    <div class="sub">${ok ? d.toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" }) : ""}${p.who ? " · par " + esc(p.who) : ""}</div>
    ${p.caption && p.caption !== names ? `<div class="cap">${esc(p.caption)}</div>` : ""}
    <div class="chips">${plats.map(x => `<span class="chip">${pdot(x)}${esc(PLAT_NAME[x] || x)}</span>`).join("")}${extra}</div>
  </div></div>`;
}
/* ---------- Planning (calendrier) ---------- */
const PLAT_BG = { tiktok: "#e4f6f5", instagram: "#fbe8f1", youtube: "#fdeaea", facebook: "#e8f0fe", x: "#efefef", threads: "#f0eef3", pinterest: "#fbe9ea" };
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfWeek = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hm = d => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
S.cal = { mode: innerWidth < 760 ? "day" : "week", day: new Date(), month: new Date(), filter: new Set() };

function jobEvents(d) {
  const jobs = arr(d.upload_post).filter(j => !j.user || j.user === S.shop.up_user || j.profile_username === S.shop.up_user);
  const loc = Object.fromEntries(d.local.filter(p => p.job_id).map(p => [String(p.job_id), p]));
  return jobs.map(j => {
    const id = String(j.job_id || j.id), l = loc[id] || {};
    const when = j.scheduled_date ? utcDate(j.scheduled_date) : new Date(l.scheduled_at);
    let plats = j.platforms || l.platforms || []; if (typeof plats === "string") { try { plats = JSON.parse(plats); } catch { plats = [plats]; } }
    let files = []; try { files = JSON.parse(l.file_ids || "[]"); } catch {}
    let names = ""; try { names = JSON.parse(l.file_names || "[]").join(", "); } catch {}
    return { id, when, plats, files, title: names || j.title || "Publication", caption: l.caption || j.title || "", who: l.who };
  }).filter(e => !isNaN(e.when)).sort((a, b) => a.when - b.when);
}
async function loadEvents() { try { S.events = jobEvents(await api("/api/scheduled")); } catch (e) { S.events = S.events || []; S.evErr = e.message; } return S.events; }
const visibleEvents = () => (S.events || []).filter(e => !S.cal.off?.size || e.plats.some(p => !S.cal.off.has(p)));

async function viewPlanning() {
  render(head("Planning", "", `<button class="btn icon" onclick="reload()" aria-label="Actualiser">${ic("refresh")}</button><a class="btn primary" href="#bibliotheque">${ic("plus")}<span class="lbl">Programmer</span></a>`) +
    `<div class="cal"><aside class="cal-side card" id="calSide"></aside><section class="cal-main card" id="calMain"><div class="skel" style="height:420px"></div></section></div>`);
  await loadEvents();
  drawCal();
}
const isMob = () => innerWidth < 760;
function drawCal() {
  if (!$("#calMain")) return;
  if (isMob()) { $("#calSide").innerHTML = ""; return drawAgenda(); }
  drawMini(); drawMain();
}
/* ---- Planning sur téléphone : bande de la semaine + agenda lisible ---- */
function drawAgenda() {
  const c = S.cal, sel = new Date(c.day.getFullYear(), c.day.getMonth(), c.day.getDate()), today = new Date(), ws = startOfWeek(sel);
  const all = visibleEvents(), hasEv = d => all.some(e => sameDay(e.when, d));
  const used = [...new Set((S.events || []).flatMap(e => e.plats))];
  const strip = [...Array(7)].map((_, i) => { const d = addDays(ws, i);
    return `<button class="ag-d ${sameDay(d, sel) ? "sel" : ""} ${sameDay(d, today) ? "today" : ""}" onclick="pickDay(${d.getTime()})"><span>${DAYS[i][0]}</span><b>${d.getDate()}</b><i class="${hasEv(d) ? "on" : ""}"></i></button>`; }).join("");
  const filters = used.length > 1 ? `<div class="ag-f">${used.map(p => `<button class="ag-fc ${c.off?.has(p) ? "off" : ""}" data-p="${p}" onclick="toggleFilter('${p}')">${pdot(p)}<span>${esc(PLAT_NAME[p] || p)}</span></button>`).join("")}</div>` : "";
  const dayLabel = d => sameDay(d, today) ? "Aujourd'hui" : sameDay(d, addDays(today, 1)) ? "Demain" : sameDay(d, addDays(today, -1)) ? "Hier" : d.toLocaleDateString("fr-FR", { weekday: "long" });
  const card = e => `<button class="ag-e" onclick="openEvent('${esc(e.id)}')">
      <span class="ag-t"><b>${hm(e.when)}</b></span>
      ${e.files[0] ? `<i class="ag-th" style="background-image:url('/api/thumb/${esc(e.files[0])}')"></i>` : `<i class="ag-th ag-th0">${ic("video")}</i>`}
      <span class="ag-x"><b>${esc(e.title)}</b><span class="ag-p">${e.plats.slice(0, 5).map(pdot).join("")}${e.who ? `<small>${esc(WHO_NAME(e.who))}</small>` : ""}</span></span>
      ${ic("right")}</button>`;
  // jour choisi + les 14 jours suivants qui ont des publications
  const groups = [];
  for (let i = 0; i < 21; i++) {
    const d = addDays(sel, i), list = all.filter(e => sameDay(e.when, d)).sort((a, b) => a.when - b.when);
    if (i === 0 || list.length) groups.push([d, list]);
  }
  const body = groups.map(([d, list], i) => `<section class="ag-g"><h3><span>${dayLabel(d)}</span><em>${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</em></h3>
      ${list.length ? list.map(card).join("") : `<div class="ag-empty">Rien de programmé ce jour-là</div>`}</section>`).join("")
    + (groups.length === 1 ? `<p class="ag-none">Rien de prévu dans les 3 semaines suivantes.</p>` : "");
  $("#calMain").innerHTML = `<div class="ag-h"><h2>${sel.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h2>
      <div class="ag-nav">${sameDay(sel, today) ? "" : `<button class="ag-today" onclick="pickDay(Date.now())">Aujourd'hui</button>`}<button class="ag-ar" aria-label="Semaine précédente" onclick="agWeek(-1)">${ic("left")}</button><button class="ag-ar" aria-label="Semaine suivante" onclick="agWeek(1)">${ic("right")}</button></div></div>
    <div class="ag-strip" id="agStrip">${strip}</div>${filters}${S.evErr ? `<p class="err">${esc(S.evErr)}</p>` : ""}<div class="ag-list">${body}</div>`;
  bindSwipe($("#agStrip"));
}
function agWeek(n) { S.cal.day = addDays(S.cal.day, 7 * n); S.cal.month = new Date(S.cal.day); drawCal(); }
function bindSwipe(el) {
  let x0 = null, y0 = 0;
  el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) agWeek(dx < 0 ? 1 : -1); }, { passive: true });
}
let _mobW = isMob();
addEventListener("resize", () => { if (isMob() !== _mobW) { _mobW = isMob(); if (S.view === viewPlanning) drawCal(); } });
function drawMini() {
  const m = S.cal.month, y = m.getFullYear(), mo = m.getMonth();
  const first = startOfWeek(new Date(y, mo, 1)), today = new Date();
  const evDays = new Set(visibleEvents().map(e => e.when.toDateString()));
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = addDays(first, i), out = d.getMonth() !== mo;
    if (i === 35 && out) break;
    cells += `<button class="md ${out ? "out" : ""} ${sameDay(d, S.cal.day) ? "sel" : ""} ${sameDay(d, today) ? "today" : ""}" onclick="pickDay(${d.getTime()})">${d.getDate()}${evDays.has(d.toDateString()) ? "<i></i>" : ""}</button>`;
  }
  const used = [...new Set((S.events || []).flatMap(e => e.plats))];
  S.cal.plats = used.length ? used : PLATS.map(p => p[0]).slice(0, 5);
  $("#calSide").innerHTML = `<div class="mini-h"><button class="btn icon sm" aria-label="Mois précédent" onclick="shiftMonth(-1)">${ic("left")}</button>
      <b>${m.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</b>
      <button class="btn icon sm" aria-label="Mois suivant" onclick="shiftMonth(1)">${ic("right")}</button></div>
    <div class="mini">${DAYS.map(x => `<span>${x[0]}</span>`).join("")}${cells}</div>
    <div class="cal-sec rs">Réseaux</div>
    <div class="cal-filters">${(used.length ? used : PLATS.map(p => p[0]).slice(0, 5)).map(p => `<label class="cf" data-p="${p}"><input type="checkbox" ${S.cal.off?.has(p) ? "" : "checked"} onchange="toggleFilter('${p}')">${pdot(p)}<span>${esc(PLAT_NAME[p] || p)}</span><em>${(S.events || []).filter(e => e.plats.includes(p)).length}</em></label>`).join("")}</div>
    <div class="cal-sec">À venir</div>
    <div class="upnext">${visibleEvents().filter(e => e.when >= new Date()).slice(0, 4).map(e => `<button class="un" onclick="openEvent('${esc(e.id)}')"><span class="un-d"><b>${e.when.getDate()}</b>${e.when.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}</span><span class="un-t"><b>${esc(e.title)}</b><small>${hm(e.when)} · ${e.plats.map(p => PLAT_NAME[p] || p).join(", ")}</small></span></button>`).join("") || `<p class="tiny muted" style="margin:4px 2px">Rien de prévu.</p>`}</div>`;
}
function drawMain() {
  const c = S.cal, mode = c.mode, base = c.day, keep = $("#wkb")?.scrollTop ?? null;
  let title, body;
  if (mode === "month") {
    title = base.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const first = startOfWeek(new Date(base.getFullYear(), base.getMonth(), 1)), today = new Date();
    let cells = "";
    for (let i = 0; i < 42; i++) {
      const d = addDays(first, i); if (i === 35 && d.getMonth() !== base.getMonth()) break;
      const ev = visibleEvents().filter(e => sameDay(e.when, d));
      cells += `<div class="mc ${d.getMonth() !== base.getMonth() ? "out" : ""}" onclick="pickDay(${d.getTime()},'day')"><span class="${sameDay(d, today) ? "today" : ""}">${d.getDate()}</span>${ev.slice(0, 3).map(e => `<button class="mpill" style="background:${PLAT_BG[e.plats[0]] || "#f2eeec"}" onclick="event.stopPropagation();openEvent('${esc(e.id)}')">${pdot(e.plats[0])}${hm(e.when)} ${esc(e.title)}</button>`).join("")}${ev.length > 3 ? `<small>+${ev.length - 3}</small>` : ""}</div>`;
    }
    body = `<div class="mgrid">${DAYS.map(x => `<span class="mh">${x}</span>`).join("")}${cells}</div>`;
  } else {
    const days = mode === "week" ? [...Array(7)].map((_, i) => addDays(startOfWeek(base), i)) : [new Date(base.getFullYear(), base.getMonth(), base.getDate())];
    const mName = d => d.toLocaleDateString("fr-FR", { month: "long" });
    const wn = (d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); })(days[0]);
    title = mode === "week" ? `${days[0].getDate()}${days[0].getMonth() !== days[6].getMonth() ? " " + days[0].toLocaleDateString("fr-FR", { month: "long" }) : ""} – ${days[6].toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : base.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const evs = visibleEvents().filter(e => days.some(d => sameDay(d, e.when)));
    const now = new Date(), today = new Date(), H = S.cal.H || 64;
    const pos = d => (d.getHours() + d.getMinutes() / 60).toFixed(3);
    const cols = days.map(d => {
      const list = evs.filter(e => sameDay(e.when, d));
      const items = list.map(e => {
        const th = e.files[0] ? `<i class="ev-th" style="background-image:url('/api/thumb/${esc(e.files[0])}')"></i>` : "";
        return `<button class="ev" style="--t:${pos(e.when)};background:${PLAT_BG[e.plats[0]] || "#f2eeec"}" onclick="openEvent('${esc(e.id)}')">
          <span class="ev-tag">${e.plats.slice(0, 4).map(pdot).join("")}<em>${hm(e.when)}</em></span>
          <span class="ev-b">${th}<span><b>${esc(e.title)}</b>${e.caption && e.caption !== e.title ? `<small>${esc(e.caption)}</small>` : ""}</span></span></button>`;
      }).join("");
      const line = sameDay(d, now) ? `<div class="now" style="--t:${pos(now)}"></div>` : "";
      return `<div class="col">${items}${line}</div>`;
    }).join("");
    const nowTag = days.some(d => sameDay(d, now)) ? `<span class="now-tag" style="--t:${pos(now)}">${hm(now)}</span>` : "";
    body = `<div class="wk ${H < 46 ? "compact" : ""}" id="wk" style="--n:${days.length};--H:${H}px">
      <div class="wk-h"><span class="tz">UTC+1</span>${days.map(d => `<button class="dh ${sameDay(d, today) ? "today" : ""} ${d.getDay() % 6 === 0 ? "we" : ""} ${d < today && !sameDay(d, today) ? "past" : ""}" onclick="pickDay(${d.getTime()},'day')"><span>${d.toLocaleDateString("fr-FR", { weekday: mode === "day" ? "long" : "short" }).replace(".", "")}</span><b>${d.getDate()}</b>${evs.some(e => sameDay(e.when, d)) ? "<i></i>" : ""}</button>`).join("")}</div>
      <div class="wk-b" id="wkb" title="Ctrl + molette pour zoomer"><div class="hrs">${[...Array(24)].map((_, i) => `<span>${String(i).padStart(2, "0")}:00</span>`).join("")}${nowTag}</div>
        <div class="cols">${cols}</div></div></div>`;
    S.cal._first = evs.length ? Math.min(...evs.map(e => e.when.getHours() + e.when.getMinutes() / 60)) : (days.some(d => sameDay(d, now)) ? now.getHours() : 8);
  }
  $("#calMain").innerHTML = `<div class="cal-top">
      <div class="seg cal-seg">${[["day", "Jour"], ["week", "Semaine"], ["month", "Mois"]].map(([k, n]) => `<label><input type="radio" name="cm" ${mode === k ? "checked" : ""} onchange="setMode('${k}')">${n}</label>`).join("")}</div>
      <div class="row cal-nav"><button class="btn icon sm" aria-label="Précédent" onclick="shift(-1)">${ic("left")}</button><button class="btn sm" onclick="pickDay(Date.now())">Aujourd'hui</button><button class="btn icon sm" aria-label="Suivant" onclick="shift(1)">${ic("right")}</button></div>
    </div><h2 class="cal-title">${title}</h2>${S.evErr ? `<p class="err">${esc(S.evErr)}</p>` : ""}${body}`;
  const wb = $("#wkb");
  if (wb) {
    const minH = Math.max(12, (wb.clientHeight - 26) / 24);
    if ((S.cal.H || 64) < minH) { S.cal.H = minH; $("#wk").style.setProperty("--H", minH + "px"); }
    wb.scrollTop = keep ?? Math.max(0, (S.cal._first - 1) * (S.cal.H || 64)); bindZoom(wb);
  }
}
/* zoom fluide : Ctrl + molette, pincement du pavé tactile, ou pincement à deux doigts */
function setZoom(wb, newH, anchorY) {
  const H = S.cal.H || 64, minH = Math.max(12, (wb.clientHeight - 26) / 24); newH = Math.max(minH, Math.min(220, newH));
  if (Math.abs(newH - H) < .1) return;
  const t = (wb.scrollTop + anchorY) / H;
  S.cal.H = newH;
  const wk = $("#wk"); wk.style.setProperty("--H", newH + "px"); wk.classList.toggle("compact", newH < 46);
  wb.scrollTop = t * newH - anchorY;
}
function bindZoom(wb) {
  wb.addEventListener("wheel", e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = wb.getBoundingClientRect();
    setZoom(wb, (S.cal.H || 64) * Math.exp(-e.deltaY * (e.deltaMode ? 0.03 : 0.0012)), e.clientY - r.top);
  }, { passive: false });
  let pinch = null;
  wb.addEventListener("touchstart", e => { if (e.touches.length === 2) { const [a, b] = e.touches; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), H: S.cal.H || 64, y: (a.clientY + b.clientY) / 2 - wb.getBoundingClientRect().top }; } }, { passive: true });
  wb.addEventListener("touchmove", e => { if (pinch && e.touches.length === 2) { e.preventDefault(); const [a, b] = e.touches; setZoom(wb, pinch.H * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, pinch.y); } }, { passive: false });
  wb.addEventListener("touchend", () => { pinch = null; }, { passive: true });
}
/* le navigateur ne zoome pas toute la page quand on fait Ctrl + molette sur le calendrier */
document.addEventListener("wheel", e => { if ((e.ctrlKey || e.metaKey) && e.target.closest?.("#wkb")) e.preventDefault(); }, { passive: false });
function setMode(m) { S.cal.mode = m; drawMain(); }
S.cal.H = (() => { try { return +localStorage.getItem("nh_calH") || 64; } catch { return 64; } })();
addEventListener("pagehide", () => { try { localStorage.setItem("nh_calH", S.cal.H); } catch {} });
function shift(n) { const c = S.cal; c.day = c.mode === "month" ? new Date(c.day.getFullYear(), c.day.getMonth() + n, 1) : addDays(c.day, n * (c.mode === "week" ? 7 : 1)); c.month = new Date(c.day); drawCal(); }
function shiftMonth(n) { S.cal.month = new Date(S.cal.month.getFullYear(), S.cal.month.getMonth() + n, 1); drawMini(); }
function pickDay(t, mode) { S.cal.day = new Date(t); S.cal.month = new Date(t); if (mode) S.cal.mode = mode; else if (innerWidth < 760 && S.cal.mode === "month") S.cal.mode = "day"; drawCal(); }
function toggleFilter(p) { const off = S.cal.off ||= new Set(); off.has(p) ? off.delete(p) : off.add(p); drawCal(); drawHeroWeek(); const l = document.querySelector(`.cf[data-p="${p}"]`); if (l) { l.classList.remove("pop"); void l.offsetWidth; l.classList.add("pop"); } }
function openEvent(id) {
  const e = (S.events || []).find(x => x.id === id); if (!e) return;
  const media = e.files[0] ? `<img class="pv" src="/api/thumb/${esc(e.files[0])}" alt="">` : "";
  openSheet(`<h2 id="sheet-title" style="padding-right:40px;word-break:break-word">${esc(e.title)}</h2>
    <p class="muted" style="margin-top:0">${e.when.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}${e.who ? " · par " + esc(WHO_NAME(e.who)) : ""}</p>${media}
    <div class="chips">${e.plats.map(p => `<span class="chip">${pdot(p)}${esc(PLAT_NAME[p] || p)}</span>`).join("")}</div>
    ${e.caption ? `<p style="white-space:pre-wrap">${esc(e.caption)}</p>` : ""}
    <div class="row" style="margin-top:16px"><button class="btn danger" onclick="cancelJob('${esc(e.id)}',this)">${ic("x")} Annuler la publication</button><button class="btn" data-close>Fermer</button></div>`);
}
async function cancelJob(jid, btn) {
  if (btn.dataset.ok !== "1") { btn.dataset.ok = "1"; btn.innerHTML = "Sûr ? Appuie encore"; return; }
  btn.disabled = true;
  try { await api(`/api/scheduled/${encodeURIComponent(jid)}`, { method: "DELETE" }); toast("Publication annulée"); closeSheet(); refreshCounts(); if ($("#calMain")) { await loadEvents(); drawCal(); } } catch (e) { toast(e.message, true); btn.disabled = false; }
}

/* mini planning de la semaine dans la carte de la bibliothèque */
S.hero = { day: new Date(), week: 0 };
function drawHeroWeek() {
  const el = $("#heroWeek"); if (!el) return;
  const today = new Date(), ws = addDays(startOfWeek(today), S.hero.week * 7), ev = visibleEvents(), sel = S.hero.day;
  const inWeek = sel >= ws && sel < addDays(ws, 7);
  const dayEv = inWeek ? ev.filter(e => sameDay(e.when, sel)) : ev.filter(e => e.when >= ws && e.when < addDays(ws, 7)).sort((a, b) => a.when - b.when);
  const label = !inWeek ? "Semaine du " + ws.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : sameDay(sel, today) ? "Aujourd'hui" : sel.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
  el.innerHTML = `<div class="hw-h"><span class="hw-nav"><button aria-label="Semaine précédente" onclick="heroWeek(-1)">${ic("left")}</button><b>${S.hero.week === 0 ? "Cette semaine" : ws.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " – " + addDays(ws, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</b><button aria-label="Semaine suivante" onclick="heroWeek(1)">${ic("right")}</button></span><a href="#planning" onclick="S.cal.day=new Date(${sel.getTime()});S.cal.mode='week'">Planning →</a></div>
    <div class="hw-days">${[...Array(7)].map((_, i) => { const d = addDays(ws, i), n = ev.filter(e => sameDay(e.when, d)).length;
      return `<button class="hw-d ${sameDay(d, sel) ? "sel" : ""} ${sameDay(d, today) ? "today" : ""} ${d < today && !sameDay(d, today) ? "past" : ""}" onclick="heroPick(${d.getTime()})"><span>${sameDay(d, today) ? "Auj." : DAYS[i][0]}</span><b>${d.getDate()}</b><i class="${n ? "" : "z"}">${n > 9 ? "+9" : (n || "")}</i></button>`; }).join("")}</div>
    <div class="hw-list">${dayEv.length ? dayEv.slice(0, 3).map(e => `<button class="hw-next" onclick="openEvent('${esc(e.id)}')">${e.files[0] ? `<i class="hw-th" style="background-image:url('/api/thumb/${esc(e.files[0])}')"></i>` : ic("clock")}<span><b>${esc(e.title)}</b><small>${hm(e.when)} · ${e.plats.slice(0, 4).map(pdot).join("")}</small></span>${ic("right")}</button>`).join("") + (dayEv.length > 3 ? `<a class="hw-more" href="#planning" onclick="S.cal.day=new Date(${sel.getTime()});S.cal.mode='day'">+${dayEv.length - 3} autres</a>` : "")
      : `<a class="hw-next" href="#planning" onclick="S.cal.day=new Date(${sel.getTime()});S.cal.mode='day'">${ic("calendar")}<span><b>Rien de programmé</b><small>${label} · ouvrir le planning</small></span>${ic("right")}</a>`}</div>`;
}
function heroPick(t) { S.hero.day = new Date(t); drawHeroWeek(); }
function heroWeek(n) { S.hero.week += n; drawHeroWeek(); } /* la sélection ne bouge pas en changeant de semaine */
/* ---------- notifications (style iOS) ---------- */
const WHO_NAME = w => (S.me?.names || {})[w] || (w === "teo" ? "Téo" : w === "pote" ? "Jules" : (w || "Quelqu'un"));
function ago(ts) {
  const d = new Date(ts), s = (Date.now() - d) / 1000;
  if (isNaN(d)) return "";
  if (s < 60) return "maintenant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400 && sameDay(d, new Date())) return `il y a ${Math.floor(s / 3600)} h`;
  if (sameDay(d, addDays(new Date(), -1))) return "hier";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
const appIcon = (kind) => kind ? (LOGOS.includes(kind) ? pdot(kind) : `<i class="nt-ic" style="background:${kind}">`) : `<i class="nt-ic"><span>N</span></i>`;
function buildNotifs(journal, files) {
  const out = [], uploaded = new Set();
  const list = (a, n = 2) => a.length <= n ? a.join(", ") : a.slice(0, n).join(", ") + ` +${a.length - n}`;
  for (const r of journal) {
    let d = {}; try { d = JSON.parse(r.detail || "{}"); } catch {}
    const who = WHO_NAME(r.who), files_ = d.files || [];
    const pl = (d.platforms || []).map(p => PLAT_NAME[p] || p);
    let n = null;
    if (r.action === "upload") { files_.forEach(f => { uploaded.add(f); (S.upBy ||= {})[f] ||= r.who; }); n = { icon: "", title: "Nouvelle créa", text: `${who} a ajouté ${files_.length > 1 ? files_.length + " créas" : "« " + (files_[0] || "une créa") + " »"} dans le Drive`, go: "#bibliotheque" }; }
    else if (r.action === "publish" && d.scheduled_at) n = { icon: (d.platforms || [])[0], title: "Publication planifiée", text: `${who} a programmé « ${list(files_, 1)} » sur ${list(pl, 3)} · ${new Date(d.scheduled_at).toLocaleString("fr-FR", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`, go: "#planning" };
    else if (r.action === "publish") n = { icon: (d.platforms || [])[0], title: "Vidéo publiée", text: `${who} a publié « ${list(files_, 1)} » sur ${list(pl, 3)}`, go: "#publie" };
    else if (r.action === "scheduled_cancel") n = { icon: "", title: "Publication annulée", text: `${who} a annulé une publication programmée`, go: "#planning" };
    else if (r.action === "create_shop") n = { icon: "", title: "Nouvelle boutique", text: `${who} a ajouté la boutique « ${d.name || ""} »`, go: "#comptes" };
    else if (r.action === "drive_delete") n = { icon: "", title: "Créa supprimée", text: `${who} a supprimé « ${d.name || "une créa"} »`, go: "#bibliotheque" };
    else if (r.action === "drive_rename") n = { icon: "", title: "Créa renommée", text: `${who} a renommé « ${d.name || ""} »`, go: "#bibliotheque" };
    else if (r.action === "login_fail") n = { icon: "#c2412d", title: "Connexion refusée", text: "Quelqu'un a essayé d'entrer avec un mauvais code", go: "#reglages" };
    if (n) out.push({ ...n, ts: r.ts });
  }
  for (const f of files || []) {
    if (isFolder(f) || uploaded.has(f.name) || !f.createdTime) continue;
    if (Date.now() - new Date(f.createdTime) > 14 * 86400e3) continue;
    const by = f.owners?.[0]?.displayName;
    out.push({ icon: "", thumb: f.thumbnailLink ? f.id : null, title: isVideo(f) ? "Nouvelle vidéo dans le Drive" : "Nouveau fichier dans le Drive", text: `« ${f.name} »${by ? " ajoutée par " + by : ""}`, ts: f.createdTime, go: "#bibliotheque", fid: f.id });
  }
  return out.sort((a, b) => new Date(b.ts) - new Date(a.ts));
}
function notifCard(n, i = 0) {
  const icon = n.icon && !n.icon.startsWith("#") ? pdot(n.icon) : `<i class="nt-ic" ${n.icon ? `style="background:${n.icon}"` : ""}><span>N</span></i>`;
  return `<a class="nt" href="${n.go}" style="--i:${i}">${icon}<span class="nt-b"><span class="nt-t"><b>${esc(n.title)}</b><em data-ts="${esc(n.ts)}">${ago(n.ts)}</em></span><span class="nt-x">${esc(n.text)}</span></span>${n.thumb ? `<i class="nt-th" style="background-image:url('/api/thumb/${esc(n.thumb)}')"></i>` : ""}</a>`;
}
function lockTime() {
  const d = new Date();
  return { t: d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), d: (x => x[0].toUpperCase() + x.slice(1))(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) };
}
setInterval(() => { const t = $("#lkTime"), d = $("#lkDate"); if (t) { const l = lockTime(); t.textContent = l.t; d.textContent = l.d; } document.querySelectorAll(".nt-t em[data-ts]").forEach(e => e.textContent = ago(e.dataset.ts)); }, 15000);
async function drawNotifs() {
  const el = $("#heroNotif"); if (!el) return;
  let j = []; try { j = await api("/api/journal"); } catch {}
  const had = JSON.stringify(S.upBy || {});
  S.notifs = buildNotifs(j, S.files);
  if (JSON.stringify(S.upBy || {}) !== had && $("#lib")) drawLib();
  if (!$("#heroNotif")) return;
  const n = S.notifs, l = lockTime();
  el.innerHTML = `${n.length ? `<div class="lk-top"><button onclick="openNotifs()">Tout voir</button></div>` : ""}
    <div class="nt-scroll ${n.length > 2 ? "more" : ""}" id="ntScroll">${n.length ? n.slice(0, 20).map(notifCard).join("")
      : `<div class="nt"><i class="nt-ic"><span>N</span></i><span class="nt-b"><span class="nt-t"><b>Tout est calme</b></span><span class="nt-x">Les ajouts, publications et plannings s'afficheront ici.</span></span></div>`}</div>
`;
  dragScroll($("#ntScroll"));
  fitNotifs();
}
/* la liste montre seulement des notifs entières (pas de bout de carte qui dépasse) */
function fitNotifs() {
  const sc = $("#ntScroll"), box = $("#heroNotif"); if (!sc || !box) return;
  sc.style.height = ""; sc.style.flex = "";
  const card = sc.querySelector(".nt"); if (!card) return;
  const gap = 8, ch = card.offsetHeight, top = box.querySelector(".lk-top")?.offsetHeight || 0;
  const avail = innerWidth < 760 ? 2 * ch + gap : box.clientHeight - top - 2;
  const n = Math.max(1, Math.floor((avail + gap) / (ch + gap)));
  sc.style.flex = "none"; sc.style.height = (n * ch + (n - 1) * gap + 4) + "px";
}
addEventListener("resize", () => requestAnimationFrame(fitNotifs));
/* glisser à la souris (clic maintenu) pour faire défiler, comme au doigt */
function dragScroll(sc) {
  if (!sc) return;
  dragScroll._ac?.abort(); const ac = dragScroll._ac = new AbortController(), sig = { signal: ac.signal }; /* une seule paire d'écouteurs globaux à la fois */
  let st = null;
  sc.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.button !== 0) return; st = { y: e.clientY, top: sc.scrollTop, moved: false }; });
  window.addEventListener("pointermove", e => {
    if (!st) return;
    const dy = e.clientY - st.y;
    if (!st.moved && Math.abs(dy) > 4) { st.moved = true; sc.classList.add("dragging"); }
    if (st.moved) { sc.scrollTop = st.top - dy; e.preventDefault(); }
  }, sig);
  window.addEventListener("pointerup", () => {
    if (!st) return;
    const moved = st.moved; st = null; sc.classList.remove("dragging");
    if (moved) { sc.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true }); }
  }, sig);
  sc.addEventListener("dragstart", e => e.preventDefault());
}
function openNotifs() {
  openSheet(`<h2 id="sheet-title">Notifications</h2><p class="muted" style="margin-top:0">Ce qui s'est passé récemment, pour toute l'équipe.</p>
    <div class="nt-list">${(S.notifs || []).slice(0, 40).map(n => notifCard(n)).join("")}</div>`);
  document.querySelectorAll(".nt-list .nt").forEach(a => a.addEventListener("click", closeSheet));
}

/* ---------- Publié ---------- */
async function viewPublished() {
  render(head("Publié", "Historique des envois sur les réseaux, avec les stats quand les réseaux les donnent.", `<button class="btn icon" onclick="reload()" aria-label="Actualiser">${ic("refresh")}</button>`) + `<div id="pb" class="list">${'<div class="skel" style="height:92px"></div>'.repeat(3)}</div>`);
  try {
    const d = await api("/api/history");
    const hist = arr(d.upload_post);
    const byReq = {};
    hist.forEach(h => { const k = h.request_id || h.id; (byReq[k] ||= []).push(h); });
    const local = d.local.filter(p => p.shop_id === S.shop.id && (!p.scheduled_at || new Date(p.scheduled_at) <= new Date()));
    const rows = [];
    local.forEach(p => { rows.push({ p, h: byReq[p.request_id] || [] }); delete byReq[p.request_id]; });
    Object.entries(byReq).forEach(([k, hs]) => { if (!hs[0].user || hs[0].user === S.shop.up_user || hs[0].profile_username === S.shop.up_user) rows.push({ p: { ...hs[0], platforms: hs.map(h => h.platform).filter(Boolean), request_id: k }, h: hs }); });
    $("#pb").innerHTML = rows.length ? rows.map(({ p, h }) => {
      const st = h.map(x => { const ok = x.success ?? (x.status ? /success|complete|published/i.test(x.status) : null);
        const link = x.post_url || x.url; return `<span class="chip ${ok === true ? "ok" : ok === false ? "err" : ""}">${esc(PLAT_NAME[x.platform] || x.platform || "")} ${ok === false ? "échec" : ""}${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">voir</a>` : ""}</span>`; }).join("");
      return postRow(p, st + (p.request_id ? `<button class="btn sm" onclick="loadStats('${esc(p.request_id)}',this)">Stats</button>` : "")) + `<div id="st_${esc(p.request_id || "")}"></div>`;
    }).join("") : emptyBox("send", "Encore rien de publié.");
  } catch (e) { $("#pb").innerHTML = `<div class="card">${esc(e.message)}</div>`; }
}
async function loadStats(rid, btn) {
  btn.disabled = true; btn.textContent = "…";
  const box = document.getElementById("st_" + rid);
  try { const d = await api(`/api/post-stats/${encodeURIComponent(rid)}`); box.innerHTML = statsGrid(d) || `<p class="tiny muted">Pas encore de stats pour cette publication.</p>`; btn.remove(); }
  catch (e) { box.innerHTML = `<p class="tiny err">${esc(e.message)}</p>`; btn.disabled = false; btn.textContent = "Stats"; }
}
const STAT_FR = { views: "Vues", video_views: "Vues", plays: "Vues", likes: "J'aime", like_count: "J'aime", comments: "Commentaires", comment_count: "Commentaires", shares: "Partages", share_count: "Partages", saves: "Enregistrements", reach: "Portée", impressions: "Impressions", followers: "Abonnés", follower_count: "Abonnés", followers_count: "Abonnés" };
function statsGrid(d) {
  const out = [];
  (function walk(o, pre) { if (!o || typeof o !== "object") return; for (const [k, v] of Object.entries(o)) {
    if (typeof v === "number" && STAT_FR[k]) out.push([(pre ? (PLAT_NAME[pre] || pre) + " · " : "") + STAT_FR[k], v]);
    else if (v && typeof v === "object") walk(v, PLAT_NAME[k] ? k : pre); } })(d, "");
  return out.length ? `<div class="stats">${out.slice(0, 24).map(([k, v]) => `<div class="stat"><span class="tiny muted">${esc(k)}</span><b>${v.toLocaleString("fr-FR")}</b></div>`).join("")}</div>` : "";
}

/* ---------- Comptes ---------- */
async function viewAccounts() {
  render(head("Réseaux sociaux", "",
    `<button class="btn" onclick="newShop()">${ic("plus")} Ajouter une boutique</button>`) + `<div id="ac"><div class="skel" style="height:300px"></div></div><div id="ns"></div>`);
  try {
    const d = await api(`/api/shops/${S.shop.id}/accounts`);
    const soc = d.profile?.social_accounts || {};
    const connected = PLATS.filter(([k]) => soc[k]).map(([k]) => k);
    $("#ac").innerHTML = `<div class="grid2"><div class="card"><div class="card-h"><span class="shop-big">${shopBadge(S.shop)}</span><div><h2>${esc(S.shop.name)}</h2><span class="tiny muted">${connected.length} réseau(x) connecté(s)</span></div></div>
      ${PLATS.map(([k, n]) => { const a = soc[k]; const nm = a && typeof a === "object" ? (a.handle || a.username || a.display_name || a.name || "") : (typeof a === "string" ? a : "");
        return `<div class="net"><span class="row" style="gap:10px">${pdot(k)}<b>${n}</b> ${nm ? `<span class="muted">${esc(nm.startsWith("@") ? nm : "@" + nm)}</span>` : ""}</span>${a ? `<span class="chip ok">Connecté</span>` : `<span class="chip">Pas connecté</span>`}</div>`; }).join("")}
      <div class="row" style="margin-top:16px"><button class="btn primary wide" onclick="connectNets(this)">${ic("link")} Connecter / gérer les réseaux</button></div>
      <p class="tiny muted">Ouvre la page sécurisée d'Upload-Post : tu te connectes à chaque réseau là-bas (on ne voit jamais tes mots de passe).</p></div>
      <div><div class="card"><div class="card-h"><span class="circle">${ic("chart")}</span><h3>Stats des comptes</h3></div><div id="accStats"><button class="btn" onclick="accStats(${JSON.stringify(connected).replace(/"/g, "&quot;")})">Charger les stats</button></div></div>
      </div></div>`;
  } catch (e) { $("#ac").innerHTML = `<div class="card">${esc(e.message)}</div>`; }
}
async function accStats(plats) {
  const box = $("#accStats"); box.innerHTML = `<p class="tiny muted">Chargement…</p>`;
  const supported = plats.filter(p => ["instagram", "tiktok", "youtube", "facebook", "x"].includes(p));
  if (!supported.length) { box.innerHTML = `<p class="tiny muted">Aucun compte connecté.</p>`; return; }
  try { const d = await api(`/api/shops/${S.shop.id}/stats?platforms=${supported.join(",")}`);
    box.innerHTML = Object.entries(d).map(([p, v]) => `<h4 style="margin:12px 0 0">${PLAT_NAME[p] || p}</h4>` + (v.error ? `<p class="tiny muted">${esc(v.error)}</p>` : (statsGrid(v) || `<p class="tiny muted">Pas de chiffres disponibles.</p>`))).join("");
  } catch (e) { box.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
async function connectNets(btn) {
  btn.disabled = true;
  try { const d = await api(`/api/shops/${S.shop.id}/connect`, { method: "POST" }); if (d.url) location.href = d.url; else toast("Lien indisponible", true); }
  catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
}
function newShop() {
  $("#ns").innerHTML = `<div class="card" style="margin-top:16px"><div class="card-h"><span class="circle">${ic("plus")}</span><h3>Ajouter une boutique</h3></div><p class="muted tiny">Crée un espace séparé : ses propres réseaux et son propre dossier dans le Drive. ${S.me.google_connected ? "" : "<b>Il faut d'abord connecter Google dans Réglages.</b>"}</p>
    <label for="nsn">Nom de la marque</label><input id="nsn" placeholder="Ex. Polark Paris"><div class="row" style="margin-top:12px"><button class="btn primary" id="nsGo">Ajouter</button></div></div>`;
  $("#nsGo").onclick = async () => { const b = $("#nsGo"); b.disabled = true;
    try { const d = await api("/api/shops", { method: "POST", json: { name: $("#nsn").value } }); S.me.shops = d.shops; setShop(d.shops[d.shops.length - 1].id); location.hash = "#comptes"; toast("Shop créé. Connecte ses réseaux."); }
    catch (e) { toast(e.message, true); b.disabled = false; } };
}

/* ---------- Réglages ---------- */
async function viewSettings() {
  const m = S.me = await api("/api/me").catch(() => S.me);
  render(head("Réglages", "Connexions et infos techniques.") + `
    <div class="grid2"><div><div class="card"><div class="card-h"><span class="circle"><img src="/static/logos/google.png" alt="" class="g-ic"></span><h2>Import depuis le téléphone / PC</h2></div>
      ${m.google_connected ? `<p><span class="chip ok">Google connecté</span> ${m.google_email ? esc(m.google_email) + " · " : ""}les imports vont dans le dossier commun du Drive.</p>` :
      `<p class="muted">Pour envoyer des fichiers dans le Drive depuis ce site, il faut relier un compte Google une fois. ${m.google_client ? "" : "D'abord, colle l'ID client et le secret Google (créés dans Google Cloud)."}</p>`}
      ${m.google_client ? `<a class="btn ${m.google_connected ? "" : "primary"}" href="/google/connect"><img src="/static/logos/google.png" alt="" class="g-ic sm"> ${m.google_connected ? "Reconnecter Google" : "Connecter Google"}</a>` : ""}
      <details ${m.google_client ? "" : "open"} style="margin-top:12px"><summary class="tiny">ID client Google</summary>
        <label for="gid">ID client</label><input id="gid" placeholder="xxxx.apps.googleusercontent.com" autocomplete="off">
        <label for="gsec">Secret client</label><input id="gsec" type="password" autocomplete="off">
        <p class="tiny muted">URI de redirection à mettre dans Google Cloud : <code>${esc(m.redirect_uri)}</code></p>
        <button class="btn" id="gSave">Enregistrer</button></details>

    </div>
    <div class="card" id="shopifyCard"><div class="card-h"><span class="circle">${ic("link")}</span><h2>Boutique Shopify · ${esc(S.shop.name)}</h2></div>
      ${(m.shopify || {})[S.shop.id]?.connected ? `<p><span class="chip ok">Connectée</span> ${esc(m.shopify[S.shop.id].name || "")} · <span class="muted">${esc(m.shopify[S.shop.id].domain)}</span></p>
        <div class="row"><a class="btn primary" href="#commandes">Voir les commandes</a><button class="btn ghost" id="shDis">Déconnecter</button></div>` :
      `<p class="muted">Relie la boutique pour voir ses commandes et les factures ici. Colle les infos de l'app « Studio » créée dans le Dev Dashboard Shopify (page Aperçu de l'app → Identifiants).</p>
        <label for="shDom">Adresse de la boutique</label><input id="shDom" placeholder="xxxx.myshopify.com" autocomplete="off">
        <label for="shId">ID client</label><input id="shId" autocomplete="off">
        <label for="shSec">Secret</label><input id="shSec" type="password" autocomplete="off">
        <button class="btn primary" id="shGo" style="margin-top:10px">Connecter</button>`}
    </div>
    <div class="card" id="clCard"><div class="card-h"><span class="circle">${ic("sparkle")}</span><h2>Claude · écriture des scripts</h2></div><p class="muted">Chargement…</p></div>
    <div class="card" id="skCard"><div class="card-h"><span class="circle">${ic("sparkle")}</span><h2>Skills des créas</h2></div><p class="muted">Chargement…</p></div>
    <div class="card" id="kieCard"><div class="card-h"><span class="circle">${ic("sparkle")}</span><h2>Kie AI · génération des créas</h2></div><p class="muted">Chargement…</p></div>
    <div class="card"><div class="card-h"><span class="circle">${ic("edit")}</span><h2>Mon prénom</h2></div><p class="muted">Affiché dans les notifications, le journal et sous les créas que tu ajoutes.</p>
      <div class="row"><input id="mn" value="${esc(WHO_NAME(m.who))}" maxlength="30" style="flex:1;min-width:0"><button class="btn primary" id="mnGo">Enregistrer</button></div></div>
    <div class="card"><div class="card-h"><span class="circle">${ic("clock")}</span><h2>Mon code d'accès</h2></div><p class="muted">${m.has_code ? "Ton code perso est actif." : "Choisis un code facile à retenir pour te connecter (au lieu du long jeton)."} Chacun choisit le sien, il est enregistré chiffré.</p>
      <label for="mc">Nouveau code</label><div class="row"><input id="mc" type="password" inputmode="text" autocomplete="new-password" style="flex:1;min-width:0"><button class="btn primary" id="mcGo">Enregistrer</button></div></div>
    </div><div><div class="card"><div class="card-h"><span class="circle">${ic("sparkle")}</span><h2>Claude</h2></div><p class="muted">Branche ton Claude au studio : il voit les créas du Drive, le planning, les stats, et peut publier ou planifier (toujours après ton « oui »).</p>
      <ol class="steps"><li>Sur claude.ai : <b>Paramètres → Connecteurs → Ajouter un connecteur personnalisé</b>.</li><li>Nom : <b>Nacrela Hub</b>. URL : ton lien perso ci-dessous.</li><li>Dans une conversation, active « Nacrela Hub » dans le menu <b>+</b> et demande par ex. « montre-moi les créas du Drive ».</li></ol>
      <label>Ton lien perso (secret, ne le partage pas)</label>
      <div class="row"><input id="mcpU" type="password" readonly value="${esc(m.mcp_personal || "")}" style="flex:1;min-width:0"><button class="btn" id="mcpShow">Voir</button><button class="btn primary" id="mcpCp">Copier</button></div></div>
    <div class="card"><div class="card-h"><span class="circle">${ic("chart")}</span><h2>Journal</h2></div><div id="jr" class="tiny muted">Chargement…</div></div></div></div>`);
  kieCard(); skCard(); clCard();
  $("#mcpShow").onclick = () => { const i = $("#mcpU"); i.type = i.type === "password" ? "text" : "password"; };
  $("#mcpCp").onclick = async () => { const i = $("#mcpU"); try { await navigator.clipboard.writeText(i.value); toast("Lien copié ✓"); } catch (e) { i.type = "text"; i.select(); toast("Sélectionné : fais Ctrl+C"); } };
  if ($("#shGo")) $("#shGo").onclick = async () => { const b = $("#shGo"); b.disabled = true; try { const r = await api(`/api/shops/${S.shop.id}/shopify`, { method: "POST", json: { domain: $("#shDom").value, client_id: $("#shId").value, client_secret: $("#shSec").value } }); toast(`${r.name} connectée ✓`); viewSettings(); } catch (e) { toast(e.message, true); b.disabled = false; } };
  if ($("#shDis")) $("#shDis").onclick = async () => { try { await api(`/api/shops/${S.shop.id}/shopify`, { method: "POST", json: { disconnect: true } }); toast("Déconnectée"); viewSettings(); } catch (e) { toast(e.message, true); } };
  $("#mnGo").onclick = async () => { try { const r = await api("/api/my-name", { method: "POST", json: { name: $("#mn").value } }); S.me.names = r.names; S.whoName = WHO_NAME(S.me.who); toast("Prénom enregistré ✓"); } catch (e) { toast(e.message, true); } };
  $("#mcGo").onclick = async () => { try { await api("/api/my-code", { method: "POST", json: { code: $("#mc").value } }); toast("Code enregistré ✓"); $("#mc").value = ""; } catch (e) { toast(e.message, true); } };
  $("#gSave").onclick = async () => { try { await api("/api/google/client", { method: "POST", json: { client_id: $("#gid").value, client_secret: $("#gsec").value } }); toast("Enregistré"); viewSettings(); } catch (e) { toast(e.message, true); } };
  try { const j = await api("/api/journal"); const AF = { login: "connexion", login_fail: "connexion refusée", upload: "import de créa", publish: "publication", scheduled_cancel: "publication annulée", google_connected: "Google connecté", google_client_set: "accès Google configuré", shopify_connected: "Shopify connecté", invoice_paid: "facture réglée", invoice_unpaid: "facture remise à régler", invoice_added: "facture ajoutée", shopify_disconnected: "Shopify déconnecté", code_changed: "code d'accès changé", create_shop: "boutique ajoutée", drive_rename: "créa renommée", drive_delete: "créa supprimée", drive_move: "créa déplacée", drive_create_folder: "dossier créé", kie_set: "clé Kie enregistrée", claude_set: "Claude branché", claude_removed: "Claude retiré", crea_script_auto: "script écrit par Claude", skill_installed: "skill installé", skill_removed: "skill retiré", crea_request: "demande de créa", crea_generate: "génération lancée", crea_delete: "créa supprimée", kie_removed: "clé Kie retirée", shop_folder: "dossier de boutique créé", web_error: "erreur" };
    $("#jr").innerHTML = j.slice(0, 40).map(r => `<div>${fmtDate(r.ts)} · <b>${esc(WHO_NAME(r.who))}</b> · ${esc(AF[r.action] || r.action)}</div>`).join("") || "Vide."; } catch (e) { $("#jr").textContent = e.message; }
}
async function clCard() {
  const el = $("#clCard"); if (!el) return;
  const h = el.querySelector(".card-h").outerHTML;
  let st; try { st = await rawApi("/api/claude"); } catch (e) { el.innerHTML = h + `<p class="muted">${esc(e.message)}</p>`; return; }
  if (!$("#clCard")) return;
  el.innerHTML = h + (st.configured
    ? `<p><span class="chip ok">Branché</span> Claude écrit le script de chaque créa tout seul, en suivant le skill du style. Tu n'as plus qu'à valider.</p>
       <div class="row"><button class="btn" id="clChg">Changer de clé</button><button class="btn ghost" id="clDel">Retirer</button></div>`
    : `<p class="muted">Pour que les scripts s'écrivent automatiquement, colle une clé API Anthropic (console.anthropic.com → API Keys). Elle est facturée à part de ton abonnement Claude, quelques centimes par script. Elle reste sur le serveur, jamais réaffichée.</p>`) +
    `<div id="clForm" ${st.configured ? "hidden" : ""}><label for="clK">Clé API Anthropic</label><div class="row"><input id="clK" type="password" autocomplete="off" spellcheck="false" style="flex:1;min-width:0"><button class="btn primary" id="clGo">Enregistrer</button></div></div>`;
  if ($("#clChg")) $("#clChg").onclick = () => { $("#clForm").hidden = false; $("#clK").focus(); };
  if ($("#clDel")) $("#clDel").onclick = async () => { try { await api("/api/claude", { method: "POST", json: { disconnect: true } }); toast("Clé retirée"); clCard(); } catch (e) { toast(e.message, true); } };
  $("#clGo").onclick = async () => { const b = $("#clGo"); b.disabled = true; try { await api("/api/claude", { method: "POST", json: { key: $("#clK").value } }); $("#clK").value = ""; toast("Claude branché ✓ Les scripts en attente s'écrivent"); clCard(); } catch (e) { toast(e.message, true); b.disabled = false; } };
}
async function skCard() {
  const el = $("#skCard"); if (!el) return;
  const h = el.querySelector(".card-h").outerHTML;
  let d; try { d = await rawApi("/api/skills"); } catch (e) { el.innerHTML = h + `<p class="muted">${esc(e.message)}</p>`; return; }
  if (!$("#skCard")) return;
  const W = d.worlds || {}, S2 = d.skills || {}, ids = Object.keys(W).filter(w => w !== "iteration");
  el.innerHTML = h + `<p class="muted">Le skill d'un style, c'est la méthode que Claude suit pour écrire ses scripts. Envoie le .zip du skill : seuls les textes sont gardés, sur le serveur du studio.</p>
    <div class="sk-list">${Object.keys(S2).length ? Object.entries(S2).map(([w, s]) => `<div class="sk-row"><span class="chip ok">${esc(W[w] || w)}</span><span class="muted">${esc(s.name)} · ${s.files} fichiers</span><button class="btn ghost sm" onclick="skDel('${w}')">Retirer</button></div>`).join("") : `<p class="tiny muted">Aucun skill pour l'instant.</p>`}</div>
    <div class="row sk-add"><select id="skW" aria-label="Style">${ids.map(w => `<option value="${w}">${esc(W[w])}</option>`).join("")}</select>
      <label class="btn primary">Envoyer un skill (.zip)<input type="file" accept=".zip,application/zip" hidden onchange="skSend(this)"></label></div>`;
}
async function skSend(inp) {
  const f = inp.files[0]; if (!f) return;
  const fd = new FormData(); fd.append("file", f, f.name); fd.append("world", $("#skW").value);
  try { const r = await crUpload("/api/skills", fd, () => {}); toast(`Skill installé ✓ (${r.files} fichiers)`); skCard(); } catch (e) { toast(e.message, true); }
}
async function skDel(w) { if (!confirm("Retirer ce skill ?")) return; try { await api("/api/skills", { method: "POST", json: { remove: w } }); skCard(); } catch (e) { toast(e.message, true); } }
async function kieCard() {
  const el = $("#kieCard"); if (!el) return;
  const h = el.querySelector(".card-h").outerHTML;
  let st; try { st = await api("/api/kie"); } catch (e) { el.innerHTML = h + `<p class="muted">${esc(e.message)}</p>`; return; }
  if (!$("#kieCard")) return;
  el.innerHTML = h + (st.configured
    ? `<p><span class="chip ok">Clé enregistrée</span> ${st.credits != null ? `Solde : <b>${Math.round(st.credits * 10) / 10} crédits</b>` : `<span class="muted">solde indisponible</span>`}</p>
       <p class="tiny muted">La clé reste sur le serveur du studio, elle ne s'affiche jamais ici. Recharger : <a href="https://kie.ai/billing" target="_blank" rel="noopener">kie.ai/billing</a></p>
       <div class="row"><button class="btn" id="kieChg">Changer de clé</button><button class="btn ghost" id="kieDel">Retirer</button></div>`
    : `<p class="muted">Pour que le studio génère les vidéos et les images, colle ta clé API Kie (kie.ai → Clés API). Elle est vérifiée puis gardée sur le serveur, jamais réaffichée.</p>`) +
    `<div id="kieForm" ${st.configured ? "hidden" : ""}><label for="kieK">Clé API Kie</label><div class="row"><input id="kieK" type="password" autocomplete="off" spellcheck="false" style="flex:1;min-width:0"><button class="btn primary" id="kieGo">Enregistrer</button></div></div>`;
  if ($("#kieChg")) $("#kieChg").onclick = () => { $("#kieForm").hidden = false; $("#kieK").focus(); };
  if ($("#kieDel")) $("#kieDel").onclick = async () => { try { await api("/api/kie", { method: "POST", json: { disconnect: true } }); toast("Clé retirée"); kieCard(); } catch (e) { toast(e.message, true); } };
  $("#kieGo").onclick = async () => { const b = $("#kieGo"); b.disabled = true; try { const r = await api("/api/kie", { method: "POST", json: { key: $("#kieK").value } }); $("#kieK").value = ""; toast(`Clé Kie enregistrée ✓ (${Math.round(r.credits * 10) / 10} crédits)`); kieCard(); } catch (e) { toast(e.message, true); b.disabled = false; } };
}
/* ---------- Commandes & Factures (DA Shopify) ---------- */
const eur = (v, c = "EUR") => Number(v || 0).toLocaleString("fr-FR", { style: "currency", currency: c });
const PAYB = { PAID: ["Payée", ""], PENDING: ["Paiement en attente", "warn"], AUTHORIZED: ["Autorisée", "warn"], PARTIALLY_PAID: ["Payée en partie", "warn"], REFUNDED: ["Remboursée", ""], PARTIALLY_REFUNDED: ["Remboursée en partie", ""], VOIDED: ["Annulée", ""], EXPIRED: ["Expirée", ""] };
const FULB = { UNFULFILLED: ["Non traitée", "yel"], PARTIALLY_FULFILLED: ["Traitée en partie", "yel"], IN_PROGRESS: ["En cours", "yel"], ON_HOLD: ["En attente", "yel"], SCHEDULED: ["Programmée", ""], FULFILLED: ["Traitée", ""], RESTOCKED: ["Réapprovisionnée", ""] };
function dayLabel(iso) {
  const d = new Date(iso), t = new Date(); const k = x => x.toDateString();
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (k(d) === k(t)) return "Aujourd'hui"; if (k(d) === k(y)) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, c => c.toUpperCase());
}
function orderBadges(o) {
  if (o.cancelled) return `<span class="sb-badge">Annulée</span>`;
  if (o.closed) return `<span class="sb-badge">Archivée</span>`;
  const f = FULB[o.fulfillment] || [o.fulfillment, ""], p = PAYB[o.payment] || [o.payment, ""];
  return `${f[1] === "yel" ? `<span class="sb-badge yel">${f[0]}</span>` : `<span class="sb-badge">${f[0]}</span>`}<span class="sb-badge ${p[1]}">${p[0]}</span>`;
}
function orderThumb(o) {
  const im = o.items.filter(i => i.img); const n = o.items.length;
  return `<span class="sh-th ${n > 1 ? "stk" : ""}">${im[0] ? `<img src="${esc(im[0].img)}" alt="" loading="lazy" decoding="async" width="52" height="52">` : ic("image")}</span>`;
}
function orderRow(o) {
  const t = new Date(o.created).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `<button class="sh-row${S.fresh?.has(o.id) ? " fresh" : ""}" onclick='openOrder(${JSON.stringify(o.id)})'>${orderThumb(o)}
    <span class="sh-mid"><span class="sh-top"><b class="sh-name">${esc(o.name)}</b>${o.note ? `<span class="sh-note" title="Note">${ic("edit")}</span>` : ""}<b class="sh-amt">${eur(o.total, o.currency)}</b></span>
      <span class="sh-badges">${orderBadges(o)}</span>
      <span class="sh-meta">${[esc(o.customer || "—"), t, `${o.qty} article${o.qty > 1 ? "s" : ""}`, esc(o.shipping || "")].filter(Boolean).join('<i></i>')}</span></span><span class="sh-chev">${ic("right")}</span></button>`;
}
function orderList(list, groupDays = true) {
  if (!list.length) return `<p class="sh-empty">Aucune commande.</p>`;
  if (!groupDays) return `<div class="sh-group">${list.map(orderRow).join("")}</div>`;
  const g = []; list.forEach(o => { const d = dayLabel(o.created); if (!g.length || g[g.length - 1][0] !== d) g.push([d, []]); g[g.length - 1][1].push(o); });
  return g.map(([d, l]) => `<h4 class="sh-day">${d}<span>${l.length} commande${l.length > 1 ? "s" : ""} · ${eur(l.filter(o => !o.cancelled).reduce((a, o) => a + Number(o.total), 0))}</span></h4><div class="sh-group">${l.map(orderRow).join("")}</div>`).join("");
}
S.orders = {};
function openOrder(id) {
  const o = S.orders[id]; if (!o) return;
  const a = o.address || {};
  $("#sheet-body").innerHTML = `<div class="shp sh-det ios-sheet">
    <div class="sh-det-h"><h2>${esc(o.name)}</h2><span class="sh-badges">${orderBadges(o)}</span></div>
    <p class="sh-sub">${new Date(o.created).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
    <div class="sh-card"><h3>Articles</h3>${o.items.map(i => `<div class="sh-it"><span class="sh-th">${i.img ? `<img src="${esc(i.img)}" alt="">` : ic("image")}<i class="sh-q">${i.q}</i></span><span class="sh-it-t"><b>${esc(i.t)}</b>${i.v ? `<small>${esc(i.v)}</small>` : ""}${i.sku ? `<small>SKU ${esc(i.sku)}</small>` : ""}</span><span class="sh-it-p">${i.price ? eur(i.price * i.q) : ""}</span></div>`).join("")}
      <div class="sh-tot"><span>Total</span><b>${eur(o.total, o.currency)}</b></div></div>
    <div class="sh-card"><h3>Client</h3><p><b>${esc(o.customer || "—")}</b>${o.email ? `<br><span class="muted">${esc(o.email)}</span>` : ""}</p>
      <h3>Adresse d'expédition</h3><p>${[a.name, a.address1, a.address2, [a.zip, a.city].filter(Boolean).join(" "), a.countryCodeV2, a.phone].filter(Boolean).map(esc).join("<br>") || "—"}</p>
      <h3>Livraison</h3><p>${esc(o.shipping || "—")}${o.tracking ? `<br><a href="${esc(o.tracking.url || "#")}" target="_blank" rel="noopener">${esc(o.tracking.company || "Suivi")} · ${esc(o.tracking.number || "")}</a>` : ""}</p>
      ${o.note ? `<h3>Note</h3><p>${esc(o.note)}</p>` : ""}</div>
    <a class="btn" href="https://admin.shopify.com/store/${esc(((S.me.shopify || {})[S.shop.id]?.domain || "").replace(".myshopify.com", ""))}/orders/${esc(o.id)}" target="_blank" rel="noopener">${ic("ext")} Ouvrir dans Shopify</a></div>`;
  $("#sheet").hidden = false;
}
const OTABS = [["Toutes", ""], ["Non traitées", "fulfillment_status:unfulfilled status:open"], ["Non payées", "financial_status:pending OR financial_status:authorized OR financial_status:partially_paid"], ["Ouvertes", "status:open"], ["Archivées", "status:closed"]];
async function viewOrders() {
  const st = (S.me.shopify || {})[S.shop.id];
  if (!st?.connected) { render(head("Commandes", "Relie d'abord la boutique Shopify.") + `<div class="card"><p class="muted">Aucune boutique Shopify reliée à ${esc(S.shop.name)}.</p><a class="btn primary" href="#reglages">Connecter Shopify</a></div>`); return; }
  S.otab ??= 0;
  const key = `${S.shop.id}|${S.otab}|${S.oq || ""}`;
  const q = [S.oq || "", OTABS[S.otab][1]].filter(Boolean).join(" ");
  const url = after => `/api/shops/${S.shop.id}/orders?q=${encodeURIComponent(q)}${after ? "&after=" + encodeURIComponent(after) : ""}`;
  /* rafraîchissement en direct : on ne redessine que la liste, sans squelette ni perte des pages chargées */
  if (S.soft && S.okey === key && $("#ol")) {
    try {
      const d = await api(url());
      const ids = new Set(d.orders.map(o => o.id)), old = new Set((S.olist || []).map(o => o.id));
      d.orders.forEach(o => S.orders[o.id] = o);
      S.olist = d.orders.concat((S.olist || []).slice(d.orders.length).filter(o => !ids.has(o.id)));
      S.fresh = new Set(d.orders.filter(o => !old.has(o.id)).map(o => o.id));
      $("#ol").innerHTML = orderList(S.olist);
    } catch {}
    return;
  }
  S.okey = key;
  render(`<div class="shp">${head("Commandes", "")}
    <div class="sh-tabs" role="tablist">${OTABS.map((t, i) => `<button role="tab" aria-selected="${i === S.otab}" class="${i === S.otab ? "on" : ""}" onclick="if(S.otab!==${i}){S.otab=${i};viewOrders()}">${t[0]}</button>`).join("")}</div>
    <div class="sh-search">${ic("search")}<input id="oq" type="search" placeholder="Rechercher par n°, client, e-mail…" autocomplete="off" maxlength="80" value="${esc(S.oq || "")}"></div>
    <div class="sh-list ios" id="ol">${S.olistKey === key && S.olist?.length ? orderList(S.olist) : '<div class="skel" style="height:86px;margin:8px 0"></div>'.repeat(6)}</div><div id="omore" class="sh-more"></div></div>`);
  const rt = S.rt; let t, busy = false;
  const load = async (after) => {
    if (busy) return; busy = true;
    try {
      const d = await api(url(after));
      if (rt !== S.rt || S.okey !== key) return;
      d.orders.forEach(o => S.orders[o.id] = o);
      S.olist = after ? S.olist.concat(d.orders.filter(o => !S.olist.some(x => x.id === o.id))) : d.orders;
      S.olistKey = key; S.fresh = null;
      $("#ol").innerHTML = orderList(S.olist);
      $("#omore").innerHTML = d.next ? `<button class="btn" id="omb">Voir plus</button>` : "";
      if (d.next) $("#omb").onclick = e => { e.target.disabled = true; e.target.textContent = "Chargement…"; load(d.next); };
    } catch (e) { if (rt === S.rt) $("#ol").innerHTML = `<div class="sh-card"><p class="err-box" style="margin:0">${esc(e.message)}</p><button class="btn" style="margin-top:10px" onclick="viewOrders()">Réessayer</button></div>`; }
    finally { busy = false; }
  };
  $("#oq").oninput = e => { clearTimeout(t); t = setTimeout(() => { S.oq = e.target.value.trim(); viewOrders().then(() => { const i = $("#oq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 400); };
  load();
}
function invStatus(i) { return i.status === "paid" ? `<span class="sb-badge ok">Réglée</span>` : `<span class="sb-badge yel">À régler</span>`; }
function invDate(i) { return new Date(i.date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); }
async function viewInvoices() {
  if (S.inv) return viewInvoice(S.inv);
  if (!(S.soft && $("#iv"))) render(`<div class="shp">${head("Factures", "Factures de Carlota : chaque facture regroupe une série de commandes Shopify.")}<div id="iv">${'<div class="skel" style="height:80px;margin:8px 0"></div>'.repeat(5)}</div></div>`);
  const rt = S.rt;
  try {
    const l = await api(`/api/shops/${S.shop.id}/invoices`); if (rt !== S.rt) return;
    S.invs = l;
    if (!l.length) { $("#iv").innerHTML = `<div class="sh-card"><p class="muted">Aucune facture pour ${esc(S.shop.name)}. Les factures de Carlota sont sur la boutique Polark Paris.</p></div>`; return; }
    const tot = l.reduce((a, i) => a + i.total, 0), due = l.filter(i => i.status !== "paid"), dueAmt = due.reduce((a, i) => a + i.total, 0);
    const n = l.reduce((a, i) => a + (i.order_to - i.order_from + 1), 0);
    $("#iv").innerHTML = `<div class="sh-kpis"><div class="sh-kpi ${due.length ? "alert" : ""}"><span class="circle">${ic("clock")}</span><span>À régler</span><b>${eur(dueAmt)}</b><small>${due.length} facture${due.length > 1 ? "s" : ""}</small></div>
      <div class="sh-kpi"><span class="circle">${ic("receipt")}</span><span>Total facturé</span><b>${eur(tot)}</b><small>${l.length} factures</small></div>
      <div class="sh-kpi"><span class="circle">${ic("shop")}</span><span>Commandes couvertes</span><b>${n.toLocaleString("fr-FR")}</b><small>#${Math.min(...l.map(i => i.order_from))} → #${Math.max(...l.map(i => i.order_to))}</small></div>
      <div class="sh-kpi"><span class="circle">${ic("chart")}</span><span>Coût moyen / commande</span><b>${eur(tot / n)}</b><small>produit + envoi</small></div></div>
      <div class="sh-card sh-tbl"><div class="sh-tr sh-th-row"><span>Facture</span><span>Date</span><span>Commandes</span><span>Statut</span><span class="r">Montant</span><span></span></div>
      ${l.map(i => `<button class="sh-tr" onclick="S.inv=${i.id};viewInvoice(${i.id})"><span><b>${esc(i.ref)}</b><small>${esc(i.supplier)}</small></span><span>${invDate(i)}</span><span>#${i.order_from} → #${i.order_to}<small>${i.order_to - i.order_from + 1} commandes</small></span><span>${invStatus(i)}</span><span class="r"><b>${eur(i.total)}</b>${i.paid != null && Math.abs(i.paid - i.total) >= 0.5 ? `<small>versé ${eur(i.paid)}</small>` : ""}</span><span class="sh-chev">${ic("right")}</span></button>`).join("")}</div>`;
  } catch (e) { $("#iv").innerHTML = `<p class="err-box">${esc(e.message)}</p>`; }
}
async function viewInvoice(id) {
  if (!(S.soft && $("#ivd") && S.invShown === id)) render(`<div class="shp"><button class="sh-back" onclick="S.inv=null;viewInvoices()">${ic("left")} Factures</button><div id="ivd">${'<div class="skel" style="height:120px;margin:8px 0"></div>'.repeat(3)}</div></div>`);
  const rt = S.rt;
  try {
    const d = await api(`/api/invoices/${id}/orders`); if (rt !== S.rt) return;
    const i = d.invoice; d.orders.forEach(o => S.orders[o.id] = o); S.invShown = id;
    const sales = d.orders.filter(o => !o.cancelled).reduce((a, o) => a + Number(o.total), 0);
    const cancel = d.orders.filter(o => o.cancelled), missing = d.expected - d.orders.length;
    $("#ivd").innerHTML = `<div class="sh-det-h"><h2>${esc(i.ref)}</h2>${invStatus(i)}</div><p class="sh-sub">${esc(i.supplier)} · ${invDate(i)} · commandes #${i.order_from} → #${i.order_to}</p>
      <div class="sh-kpis"><div class="sh-kpi ${i.status !== "paid" ? "alert" : ""}"><span class="circle">${ic("receipt")}</span><span>Montant facturé</span><b>${eur(i.total)}</b><small>${i.paid != null ? "versé " + eur(i.paid) : "pas encore payée"}</small></div>
        <div class="sh-kpi"><span class="circle">${ic("shop")}</span><span>Commandes</span><b>${d.orders.length}</b><small>${cancel.length ? cancel.length + " annulée" + (cancel.length > 1 ? "s" : "") : "aucune annulée"}${missing > 0 ? ` · ${missing} introuvable${missing > 1 ? "s" : ""}` : ""}</small></div>
        <div class="sh-kpi"><span class="circle">${ic("chart")}</span><span>Ventes de ces commandes</span><b>${eur(sales)}</b><small>hors annulées</small></div>
        <div class="sh-kpi"><span class="circle">${ic("sparkle")}</span><span>Reste après facture</span><b>${eur(sales - i.total)}</b><small>ventes TTC − facture, avant pub</small></div></div>
      ${i.note ? `<div class="sh-card sh-info">${ic("edit")}<span>${esc(i.note)}</span></div>` : ""}
      <div class="sh-actions">${i.status === "paid" ? `<button class="btn ghost" id="ipay">Marquer comme non réglée</button>` : `<button class="btn primary" id="ipay">${ic("check")} Marquer comme réglée</button>`}</div>
      ${d.error ? `<p class="err-box">${esc(d.error)}</p>` : ""}
      <div class="sh-list ios">${orderList(d.orders, true)}</div>`;
    $("#ipay").onclick = async (ev) => { ev.target.disabled = true; try { await api(`/api/invoices/${id}/paid`, { method: "POST", json: { paid: i.status !== "paid" } }); toast(i.status !== "paid" ? "Facture marquée réglée ✓" : "Facture remise à régler"); viewInvoice(id); } catch (e) { ev.target.disabled = false; toast(e.message, true); } };
  } catch (e) { $("#ivd").innerHTML = `<p class="err-box">${esc(e.message)}</p>`; }
}
/* Bloc « Boutique » de l'accueil */
async function drawHomeShop() {
  const box = $("#homeShop"); if (!box) return;
  const st = (S.me.shopify || {})[S.shop.id]; const rt = S.rt;
  if (!st?.connected) { box.innerHTML = ""; return; }
  try {
    const [o, inv] = await Promise.all([api(`/api/shops/${S.shop.id}/orders?q=`), api(`/api/shops/${S.shop.id}/invoices`).catch(() => [])]);
    if (rt !== S.rt) return;
    o.orders.forEach(x => S.orders[x.id] = x);
    const today = o.orders.filter(x => dayLabel(x.created) === "Aujourd'hui" && !x.cancelled);
    const todo = o.orders.filter(x => !x.closed && !x.cancelled && x.fulfillment === "UNFULFILLED");
    const due = inv.filter(i => i.status !== "paid");
    box.innerHTML = `<div class="shp home-shop"><div class="home-l">
      <div class="home-kpis"><a class="sh-kpi" href="#commandes"><span class="circle">${ic("shop")}</span><span>Commandes aujourd'hui</span><b>${today.length}</b><small>${eur(today.reduce((a, x) => a + Number(x.total), 0))} de ventes</small></a>
      <a class="sh-kpi" href="#commandes" onclick="S.otab=1"><span class="circle">${ic("send")}</span><span>Non traitées</span><b>${todo.length}${o.next && todo.length === o.orders.length ? "+" : ""}</b><small>à expédier</small></a>
      ${inv.length ? `<a class="sh-kpi ${due.length ? "alert" : ""}" href="#factures"><span class="circle">${ic("receipt")}</span><span>À régler à Carlota</span><b>${due.length ? eur(due.reduce((a, i) => a + i.total, 0)) : "0 €"}</b><small>${due.length ? due.length + " facture" + (due.length > 1 ? "s" : "") : "tout est réglé"}</small></a>` : ""}</div>
      ${inv.length ? `<div class="sh-card home-inv"><div class="home-last-h"><b>Factures Carlota</b><a href="#factures">Tout voir</a></div>${inv.slice(0, 3).map(i => `<a class="home-inv-r" href="#factures" onclick="S.inv=${i.id}"><span><b>${esc(i.ref)}</b><small>#${i.order_from} → #${i.order_to} · ${invDate(i)}</small></span>${invStatus(i)}<b class="r">${eur(i.total)}</b></a>`).join("")}</div>` : ""}</div>
      <div class="sh-card home-last"><div class="home-last-h"><b>Dernières commandes</b><a href="#commandes">Tout voir</a></div>${o.orders.slice(0, 3).map(orderRow).join("") || `<p class="sh-empty">Aucune commande.</p>`}</div></div>`;
  } catch (e) { box.innerHTML = ""; }
}
async function newFolder(btn) {
  btn.disabled = true;
  try { await api(`/api/shops/${S.shop.id}/new-folder`, { method: "POST" }); S.me = await api("/api/me"); S.shop = S.me.shops.find(s => s.id === S.shop.id); toast("Nouveau dossier créé"); } catch (e) { toast(e.message, true); btn.disabled = false; }
}

/* centre parfaitement chaque logo dans sa pastille, quel que soit son dessin */
function fitLogos(root = document) {
  root.querySelectorAll(".pdot svg:not([data-fit])").forEach(sv => {
    try { const b = sv.getBBox(); if (!b.width) return; const m = Math.max(b.width, b.height);
      sv.setAttribute("viewBox", `${b.x + b.width / 2 - m / 2} ${b.y + b.height / 2 - m / 2} ${m} ${m}`); sv.dataset.fit = "1"; } catch {}
  });
}
new MutationObserver(() => requestAnimationFrame(() => fitLogos())).observe(document.body, { childList: true, subtree: true });
/* ===== Créatives : itérer une pub concurrente / multivers ===== */
const CR_MARKET_LANG = { "France": "Français", "Allemagne": "Allemand", "Autriche": "Allemand", "Suisse": "Allemand", "Belgique": "Français", "Pays-Bas": "Néerlandais", "Italie": "Italien", "Espagne": "Espagnol", "Royaume-Uni": "Anglais", "États-Unis": "Anglais" };
const CR_LANGS = [["fr", "Français"], ["de", "Allemand"], ["en", "Anglais"], ["it", "Italien"], ["es", "Espagnol"], ["nl", "Néerlandais"]];
const CR_MARKETS = ["France", "Allemagne", "Autriche", "Suisse", "Belgique", "Pays-Bas", "Italie", "Espagne", "Royaume-Uni", "États-Unis"];
const CR_WORLDS = [
  ["ugc", "UGC", "Face caméra, filmé au téléphone", "#C9907E", "#7E4A55", "M18 14h20a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3z"],
  ["clay", "Clay motion", "Pâte à modeler, image par image", "#E3A07A", "#B5634A", "M28 12a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM14 44c2-8 8-12 14-12s12 4 14 12"],
  ["briques", "Jouet en briques", "Figurines et décors en briques", "#F2B636", "#D9752B", "M14 24h28v16H14zM18 24v-5h6v5M32 24v-5h6v5"],
  ["blocs", "Jeu vidéo en blocs", "Perso cubique, monde en voxels", "#5FB86B", "#2E7D5B", "M16 18l12-6 12 6v16l-12 6-12-6zM16 18l12 6 12-6M28 24v16"],
  ["cartoon", "Cartoon 3D", "Façon film d’animation familial", "#7FA8E8", "#5662C9", "M28 12a12 12 0 1 1 0 24 12 12 0 0 1 0-24zM22 29c4 3 8 3 12 0"],
  ["micro", "Micro-trottoir", "Interview dans la rue", "#8FB3BC", "#3F6A75", "M24 12h8v16h-8zM28 28v14M20 42h16"],
  ["podcast", "Podcast", "Deux voix, deux micros", "#A07AB8", "#5E3F7A", "M14 28a14 14 0 0 1 28 0v8h-6v-8M14 36v-8h6v8z"],
  ["scene", "Talk sur scène", "Une scène, un public", "#4C6FD1", "#23336E", "M28 12a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM20 40l8-14 8 14M10 44h36"],
  ["clip", "Clip musical", "Le script en chanson, mis en images", "#E2779A", "#9C3A63", "M22 38V16l18-4v22M22 38a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM40 34a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"],
  ["squelettes", "Squelettes 3D", "Dessin animé 3D de squelettes", "#C7BBA8", "#7D705E", "M28 12c7 0 11 5 11 11 0 4-2 6-4 7v5H21v-5c-2-1-4-3-4-7 0-6 4-11 11-11z"],
  ["tableau", "Tableau blanc", "Une main qui dessine au feutre", "#9CC9A8", "#4F8A63", "M12 16h32v22H12zM18 30l6-6 5 4 9-8"],
  ["grille", "Monde bleu quadrillé", "3D dans un monde bleu quadrillé", "#6FB6E8", "#2C64B5", "M12 20h32M12 28h32M12 36h32M20 12v32M28 12v32M36 12v32"]
];
const CR_NEON = [["#FF9A5C", "#FF4FA0"], ["#FFB86B", "#FF7A45"], ["#FFD54A", "#FF8A3D"], ["#5CFF9A", "#22C1C3"], ["#7AA8FF", "#B06BFF"], ["#4FE3FF", "#3D7BFF"], ["#C77DFF", "#FF5FD2"], ["#5C8DFF", "#A64DFF"], ["#FF5FA8", "#FF9CDA"], ["#E9E2D0", "#9F8BFF"], ["#7CFFB2", "#4FD1FF"], ["#4FB8FF", "#2F6BFF"]];
const CR_READY = new Set(["cartoon", "ugc"]); /* univers branchés de bout en bout (script Claude + génération Kie) */
const CR_SEC = 30, CR_PER_S = 28; /* Seedance 2.5 sur Kie : 28 crédits/s en 480p, 30 s par vidéo */
function crState() {
  if (!S.cr || S.cr.shop !== S.shop.id) S.cr = { shop: S.shop.id, tab: S.cr?.tab || "iter", step: 1, lang: "de", fmt: "9:16", market: "Allemagne", product: "", files: [], worlds: new Set(["cartoon"]), custom: "", note: "", products: null, perr: "" };
  return S.cr;
}
async function crProducts() {
  const c = crState(); if (c.products) return;
  try { const d = await api(`/api/shops/${S.shop.id}/products`); c.products = d.products || []; c.perr = d.error || ""; }
  catch (e) { c.products = []; c.perr = e.message; }
  if (!c.product && c.products[0]) c.product = c.products[0].id;
}
const CR_VIEWS = ["creatives", "multivers", "mes-creas"], CR_HASH = { iter: "creatives", multi: "multivers", mine: "mes-creas" };
async function viewCreatives() {
  const c = crState(), rt = S.rt, h = (location.hash || "").slice(1);
  const t = Object.keys(CR_HASH).find(k => CR_HASH[k] === h) || "iter";
  if (c.tab !== t) { c.tab = t; c.step = 1; if (t === "iter" && c.worlds.size !== 1) c.worlds = new Set([[...c.worlds].find(w => CR_READY.has(w)) || "cartoon"]); if (t === "multi" && c.files.length > 1) c.files = c.files.slice(0, 1); }
  drawCreatives();
  await crProducts();
  if (rt === S.rt && CR_VIEWS.includes((location.hash || "").slice(1))) drawCreatives();
}
function crTab(t) { const c = crState(); if ((location.hash || "").slice(1) === CR_HASH[t]) { c.step = 1; drawCreatives(); scrollTo(0, 0); } else location.hash = "#" + CR_HASH[t]; }
function crSet(k, v) { const c = crState(); c[k] = v; if (k === "market") c.lang = (CR_LANGS.find(x => x[1] === CR_MARKET_LANG[v]) || ["de"])[0]; drawCreatives(); }
function crWorld(id) {
  const c = crState();
  if (c.tab !== "multi") { if (c.worlds.size === 1 && c.worlds.has(id)) return; c.worlds = new Set([id]); return drawCreatives(); } /* un seul style à la fois */
  const on = !c.worlds.has(id); on ? c.worlds.add(id) : c.worlds.delete(id);
  const b = document.querySelector(`.cr-world[data-w="${id}"]`), bar = document.querySelector(".cr-bar") || document.querySelector("#crDock");
  if (!b || !bar) return drawCreatives();
  b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  const t = b.querySelector(".cr-tick"); if (on && !t) b.querySelector(".cr-art").insertAdjacentHTML("afterend", `<span class="cr-tick">${ic("check")}</span>`); else if (!on && t) t.remove();
  if (bar.id === "crDock") { bar.innerHTML = crDock(); return; }
  const n = c.worlds.size; bar.querySelector(".muted").innerHTML = c.tab === "multi" ? `<b>${n}</b> univers · <b>${n}</b> pub${n > 1 ? "s" : ""} à tester` : `<b>${n}</b> style${n > 1 ? "s" : ""} · ${crCostW([...c.worlds])}`; bar.querySelector(".cr-go").disabled = !n;
}
function crFiles(list) {
  const c = crState(); const img = c.tab !== "multi", ok = [...list].filter(f => /^video\//.test(f.type) || /\.(mp4|mov|webm)$/i.test(f.name) || (img && /^image\/(jpeg|png|webp)$/.test(f.type)));
  if (!ok.length) return toast(img ? "Glisse une vidéo (MP4, MOV, WebM) ou une photo (JPG, PNG)" : "Glisse une vidéo MP4, MOV ou WebM", true);
  c.files = [...ok].slice(0, 1); drawCreatives();
}
function crURL(f) { if (!(f instanceof Blob)) return ""; if (!f._u) f._u = URL.createObjectURL(f); return f._u; }
function crVid(f, cls = "") { const u = crURL(f); if (u && /^image\//.test(f.type)) return `<img class="${cls}" src="${u}" alt="">`; return u ? `<video class="${cls}" src="${u}" autoplay muted loop playsinline preload="metadata" onloadedmetadata="crDur(this)"></video>` : `<span class="${cls} cr-vph"></span>`; }
function crDur(v) { const s = Math.round(v.duration || 0), el = v.closest("[data-dur]"); const c = crState(); if (s && c.refDur !== Math.min(s, 39)) { c.refDur = Math.min(s, 39); const dk = $("#crDock"); if (dk) dk.innerHTML = crDock(); } if (el && s) el.querySelector(".cr-dur").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function crPimgAdd(list) { crKeep(); const c = crState(); c.pimgs = [...(c.pimgs || []), ...[...list].filter(f => /^image\/(jpeg|png|webp)$/.test(f.type))].slice(0, 3); drawCreatives(); }
function crRemove(i) { const c = crState(), f = c.files[i]; if (f && f._u) URL.revokeObjectURL(f._u); c.files.splice(i, 1); drawCreatives(); }
function crDrop(e) { e.preventDefault(); e.currentTarget.classList.remove("over"); crFiles(e.dataTransfer.files); }
function crKeep() { const c = crState(), n = $("#crNote"), w = $("#crCustom"), i = $("#crIdea"); if (n) c.note = n.value; if (w) c.custom = w.value; if (i) c.idea = i.value; }
async function crLaunch() {
  crKeep();
  const c = crState();
  const multi = c.tab === "multi";
  if (multi && !c.files.length) return toast("Ajoute d’abord la pub de départ", true);
  if (!multi && (c.idea || "").trim().length < 10) return toast("Décris ton idée en quelques mots", true);
  const worlds = [...c.worlds].filter(w => crReady(w));
  if (worlds.includes("ugc") && !c.perso) return toast("UGC : choisis ou ajoute ton perso", true);
  if (worlds.includes("ugc") && !(c.files[0] && /^video\//.test(c.files[0].type || "video/"))) return toast("UGC : ajoute la vidéo de référence à copier", true);
  if (!worlds.length) return toast("Choisis au moins un univers", true);
  const p = (c.products || []).find(x => x.id === c.product) || (c.products || [])[0] || { title: c.product };
  const btn = document.querySelector(".cr-launch, .cr-dock-go"); if (btn) btn.disabled = true;
  try {
    let n = 0;
    for (const f of (c.files.length ? c.files : [null])) {
      const fd = new FormData();
      if (f) fd.append("file", f, f.name); fd.append("kind", multi ? "multi" : "idee"); if (!multi) fd.append("idea", c.idea.trim()); fd.append("worlds", JSON.stringify(worlds));
      fd.append("product", JSON.stringify({ id: p.id || "", title: p.title || "", image: p.image || "", full: p.full || "", desc: p.desc || "" }));
      fd.append("market", c.market); fd.append("lang", c.lang); fd.append("note", c.note || ""); if (c.perso) fd.append("perso_id", c.perso); if (c.keepAudio) fd.append("keep_audio", "1"); (c.pimgs || []).forEach(p => fd.append("pimgs", p, p.name));
      await crUpload(`/api/shops/${S.shop.id}/creas/new`, fd, pc => { if (f) toast(`Envoi de ${f.name}… ${pc} %`); });
      n += worlds.length;
    }
    c.files = []; c.pimgs = []; c.step = 1; c.idea = "";
    toast(`${n} demande${n > 1 ? "s" : ""} envoyée${n > 1 ? "s" : ""} ✓ Demande à Claude d’écrire les scripts`);
    location.hash = "#mes-creas";
  } catch (e) { toast(e.message, true); if (btn) btn.disabled = false; }
}
function crUpload(url, fd, onPc) {
  return new Promise((ok, ko) => {
    const x = new XMLHttpRequest(); let last = -1;
    x.open("POST", url); x.setRequestHeader("x-nh", "1");
    x.upload.onprogress = e => { if (e.lengthComputable) { const pc = Math.round(e.loaded / e.total * 100); if (pc - last >= 10 || pc === 100) { last = pc; onPc(pc); } } };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : ko(new Error(j.error || `Erreur ${x.status}`)); };
    x.onerror = () => ko(new Error("Connexion perdue pendant l’envoi"));
    x.send(fd);
  });
}
function crChips(list, cur, fn) {
  return list.map(([v, l]) => `<button type="button" class="cr-chip ${v === cur ? "on" : ""}" aria-pressed="${v === cur}" onclick="crKeep();${fn}('${v}')">${esc(l)}</button>`).join("");
}
function crProductField() {
  const c = crState();
  if (c.products === null) return `<div class="cr-field cr-load">Chargement des produits…</div>`;
  if (!c.products.length) return `<input class="cr-field" id="crProdTxt" placeholder="Nom du produit" value="${esc(c.product)}" oninput="crState().product=this.value"><small class="muted">${c.perr ? "Produits Shopify indisponibles : " + esc(c.perr) : "Aucun produit actif dans cette boutique."}</small>`;
  const p = c.products.find(x => x.id === c.product) || c.products[0];
  return `<button type="button" class="cr-select cr-pick" aria-haspopup="listbox" onclick="crPick(event,this,'product')">${p.image ? `<img src="${esc(p.image)}" alt="">` : `<span class="cr-ph"></span>`}<span class="cr-val">${esc(p.title)}</span>${ic("down")}</button>`;
}
function crDropzone(multi) {
  const c = crState();
  if (multi && c.files.length) { const f = c.files[0];
    return `<div class="cr-pubcard" data-dur>${crVid(f, "cr-pv")}<div class="cr-pi"><small>Ta pub de départ</small><b title="${esc(f.name)}">${esc(f.name)}</b>
      <span class="cr-meta"><span class="cr-dur">—</span><i></i>${fmtSize(f.size)}</span>
      <span class="row"><label class="btn ghost sm">Changer<input type="file" accept="video/mp4,video/quicktime,video/webm" hidden onchange="crState().files=[];crFiles(this.files)"></label><button type="button" class="btn ghost sm" onclick="crRemove(0)">Retirer</button></span></div></div>`; }
  const list = c.files.length ? `<div class="cr-thumbs">${c.files.map((f, i) => `<div class="cr-thumb" data-dur>${crVid(f, "cr-tv")}<span class="cr-tn"><b title="${esc(f.name)}">${esc(f.name)}</b><small><span class="cr-dur">—</span> · ${fmtSize(f.size)}</small></span><button type="button" aria-label="Retirer ${esc(f.name)}" onclick="crRemove(${i})">×</button></div>`).join("")}</div>` : "";
  return `<label class="cr-drop" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="crDrop(event)">
      <input type="file" accept="video/mp4,video/quicktime,video/webm${multi ? "" : ",image/jpeg,image/png,image/webp"}" hidden onchange="crFiles(this.files)">
      <span class="cr-up"><svg viewBox="0 0 24 24"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg></span>
      <b>${multi ? "Dépose la pub qui a marché" : crState().worlds.has("ugc") ? "Dépose ta vidéo de référence" : "Dépose une inspiration"}</b>
      <span class="muted">${multi ? "Une vidéo · MP4, MOV ou WebM" : crState().worlds.has("ugc") ? "La vidéo à copier (gestes, cadrage, lieu) · MP4, MOV ou WebM" : "Une vidéo ou une photo · MP4, MOV, WebM, JPG ou PNG"}</span>
    </label>${list}`;
}
function crDock() {
  const c = crState(), ws = [...c.worlds].filter(w => crReady(w)), names = Object.fromEntries(CR_WORLDS.map(w => [w[0], w[1]]));
  const ugcS = c.files[0] && c.refDur ? c.refDur : 13;
  const tot = ws.reduce((a, w) => a + (w === "ugc" ? 6 * ugcS : CR_SEC * CR_PER_S), 0);
  return `<div class="cr-dock-l">${ws.length ? ws.map((w, i) => `<span class="cr-dock-tag" style="--d:${CR_NEON[CR_WORLDS.findIndex(x => x[0] === w) % CR_NEON.length][0]}">${esc(names[w] || w)}</span>`).join("") : `<span class="cr-dock-none">Choisis un style</span>`}
      <small>${ws.length} vidéo${ws.length > 1 ? "s" : ""}${ws.includes("ugc") ? ` · UGC ${c.files[0] && c.refDur ? c.refDur + " s, " : ""}calé sur ta référence (39 s max)${c.keepAudio ? " · son de la référence" : ` · elle parle ${(CR_MARKET_LANG[c.market] || "").toLowerCase()}`}` : ""}</small></div>
    <div class="cr-dock-c"><b>${tot}</b><small>crédits Kie</small></div>
    <button class="cr-dock-go" ${ws.length ? "" : "disabled"} onclick="crLaunch()">${ic("sparkle")}<span>Créer ma créa</span></button>`;
}
function crCostW(worlds) { const n = worlds.length; let tot = 0; worlds.forEach(w => tot += w === "ugc" ? 6 * 13 : CR_SEC * CR_PER_S); return `${n} vidéo${n > 1 ? "s" : ""} · environ <b>${tot} crédits Kie</b>${worlds.includes("ugc") ? " (UGC : 13 s max, calé sur la référence)" : ""}`; }
function crCost(n) { return `${n} vidéo${n > 1 ? "s" : ""} écrite${n > 1 ? "s" : ""} puis tournée${n > 1 ? "s" : ""} · environ <b>${n * CR_SEC * CR_PER_S} crédits Kie</b> (${CR_SEC} s chacune)`; }
function drawCreatives() {
  const c = crState();
  const tabs = `<div class="cr-tabs" role="tablist">${[["iter", "Itérer une pub"], ["multi", "Multivers"], ["mine", "Mes créas"]].map(([k, l]) => `<button role="tab" aria-selected="${c.tab === k}" class="${c.tab === k ? "on" : ""}" onclick="crTab('${k}')">${l}</button>`).join("")}</div>`;
  let body = "";
  if (c.tab === "iter") body = crIter();
  else if (c.tab === "multi") body = c.step === 1 ? crMulti1() : c.step === 2 ? crMulti2() : crMulti3();
  else body = crMine();
  render(head(c.tab === "mine" ? "Mes créas" : "Créatives", c.tab === "mine" ? "Tes créatives IA : à valider, en cours et prêtes." : "", tabs) + body);
}
function crSettings(multi, noNote) {
  const c = crState();
  return `<div class="cr-grid2">
      <div><span class="cr-lbl">Produit de la nouvelle pub</span>${crProductField()}</div>
      <div><span class="cr-lbl">Pays et langue de la pub</span><button type="button" class="cr-select cr-pick" aria-haspopup="listbox" onclick="crPick(event,this,'market')">${crFlag(c.market)}<span class="cr-val">${esc(c.market)} <small class="cr-lang">· ${esc(CR_MARKET_LANG[c.market] || "")}</small></span>${ic("down")}</button></div>
    </div>
    <p class="cr-hint">Produits de la boutique ouverte : <b>${esc(S.shop.name)}</b>. Change de boutique en haut à gauche.</p>
    <span class="cr-lbl">Photos du produit <span class="muted">(facultatif, 3 max : sous plusieurs angles, en main… la photo Shopify est déjà prise)</span></span>
    <div class="cr-pimgs">${(c.pimgs || []).map((f, i) => `<div class="cr-pimg"><img src="${crURL(f)}" alt=""><button type="button" aria-label="Retirer la photo" onclick="crState().pimgs.splice(${i},1);drawCreatives()">×</button></div>`).join("")}
      ${(c.pimgs || []).length < 3 ? `<label class="cr-pimg add"><span class="cr-up"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span>Ajouter</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onchange="crPimgAdd(this.files)"></label>` : ""}</div>${noNote ? "" : `
    <label class="cr-lbl" for="crNote">Tes consignes</label>
    <textarea id="crNote" class="cr-field" rows="3" placeholder="${multi ? "Elles passent avant tout, dans chaque univers : une durée, un ton, une scène à garder…" : "Facultatif : un angle, un persona, une offre, ce qu’on doit voir…"}">${esc(c.note)}</textarea>
    <p class="cr-hint">Elles passent avant tout le reste.</p>`}`;
}
function crReady(w) { return CR_READY.has(w) && !(w === "ugc" && crState().tab === "multi"); } /* UGC = vidéo de référence à copier : pas avec la pub d'un concurrent */
function crWorldGrid() {
  const c = crState();
  return `<div class="cr-worlds">${[...CR_WORLDS].sort((a, b) => crReady(b[0]) - crReady(a[0])).map(([id, name, desc, c1, c2, d], wi) => !crReady(id) ? `<div class="cr-world off" aria-disabled="true" title="Pas encore disponible">
        <span class="cr-art" style="background:linear-gradient(150deg,${c1},${c2})"><svg viewBox="0 0 56 56"><path d="${d}"/></svg></span><span class="cr-soon">Bientôt</span>
        <span class="cr-wt"><b>${name}</b><small>${desc}</small></span></div>` : `<button type="button" class="cr-world ${c.worlds.has(id) ? "on" : ""}" style="--g1:${CR_NEON[wi % CR_NEON.length][0]};--g2:${CR_NEON[wi % CR_NEON.length][1]}" data-w="${id}" aria-pressed="${c.worlds.has(id)}" onclick="crKeep();crWorld('${id}')">
        <span class="cr-art" style="background:linear-gradient(150deg,${c1},${c2})"><svg viewBox="0 0 56 56"><path d="${d}"/></svg></span>${c.worlds.has(id) ? `<span class="cr-tick">${ic("check")}</span>` : ""}
        <span class="cr-wt"><b>${name}</b><small>${desc}</small></span></button>`).join("")}
${c.tab === "multi" ? `<div class="cr-world cr-own off" aria-disabled="true"><span class="cr-soon">Bientôt</span><b>Ton univers</b><label class="cr-hint" for="crCustom">En tes mots</label><textarea id="crCustom" class="cr-field" rows="4" disabled placeholder="Une pub en ASMR, un faux JT, un film de casse…"></textarea></div>` : ""}
    </div>`;
}
function crLang(v) { crSet("lang", v); }
function crFmt(v) { crSet("fmt", v); }
function crIter() {
  const c = crState(), n = [...c.worlds].filter(w => CR_READY.has(w)).length;
  return `<section class="cr-idea">
    <h2 class="cr-big">Décris ta <em>créa</em></h2>
    <p class="muted cr-lead">Tes idées en vrac : l’histoire, le ton, une scène, une réplique… Choisis un style, Claude écrit le script, tu valides, Kie la tourne.</p>
    <label class="cr-lbl" for="crIdea">Ton idée</label>
    <textarea id="crIdea" class="cr-field cr-ideabox" rows="6" placeholder="Ex. : une fille se fait juger par sa belle-mère parce que ses ongles sont abîmés, elle sort le stylo, 5 minutes plus tard tout le monde veut le même. Ton drôle, à la fin elle dit la marque.">${esc(c.idea || "")}</textarea>
    <span class="cr-lbl">Le style</span>
    ${crWorldGrid()}
    ${c.worlds.has("ugc") ? `<div class="cr-ugc">
      <div><span class="cr-lbl">1. Ton perso <span class="muted">(1 à 3 photos de ton avatar)</span></span><div id="crPersos" class="cr-persos">Chargement…</div></div>
      <div><span class="cr-lbl">2. Ta vidéo de référence <span class="muted">(les gestes, le cadrage et le lieu à copier · 39 s max)</span></span>${crDropzone(false)}
        <label class="cr-check"><input type="checkbox" ${c.keepAudio ? "checked" : ""} onchange="crKeep();crState().keepAudio=this.checked;$('#crDock').innerHTML=crDock()"><span><b>Garder le son de la référence</b> (trend, playback). Sinon, elle parle elle-même en ${esc((CR_MARKET_LANG[c.market] || "").toLowerCase())}.</span></label></div>
    </div>
    <div class="cr-ideaset">${crSettings(false, true)}</div>` : `
    <div class="cr-ideaset">${crSettings(false, true)}
      <span class="cr-lbl">Une inspiration ? <span class="muted">(facultatif : photo ou vidéo)</span></span>${crDropzone(false)}</div>`}
    <div class="cr-dock" id="crDock">${crDock()}</div>
  </section>
  <div class="cr-sec"><h2>Tes créas</h2><button class="btn ghost sm" onclick="crTab('mine')">Tout voir</button></div><div id="crList" data-limit="3">${crEmpty()}</div>`;
}
function crSteps(n) {
  const L = ["La pub", "Les univers", "Les réglages"];
  return `<div class="cr-prog" role="group" aria-label="Étape ${n} sur 3 : ${L[n - 1]}"><span class="cr-prog-t">Étape ${n} sur 3 <i>·</i> ${L[n - 1]}</span>
    <span class="cr-prog-bars">${L.map((l, i) => `<button type="button" class="${i + 1 < n ? "done" : i + 1 === n ? "cur" : ""}" ${i + 1 < n ? `onclick="crKeep();crState().step=${i + 1};drawCreatives()" aria-label="Revenir à : ${l}"` : `tabindex="-1" aria-hidden="true"`}></button>`).join("")}</span></div>`;
}
function crMulti1() {
  const c = crState();
  return `<section class="cr-multi cr-s1">${crSteps(1)}
    <h2 class="cr-big">Une pub qui a marché.<br><em>On en fait un multivers.</em></h2>
    <div class="cr-narrow">${crDropzone(true)}
    <div class="cr-foot"><span></span><button class="btn primary cr-go" ${c.files.length ? "" : "disabled"} onclick="crState().step=2;drawCreatives();scrollTo(0,0)">Choisir les univers →</button></div></div></section>`;
}
function crMulti2() {
  const c = crState(), f = c.files[0];
  [...c.worlds].forEach(w => { if (!crReady(w)) c.worlds.delete(w); }); c.custom = "";
  const n = c.worlds.size + (c.custom.trim() ? 1 : 0);
  return `<section class="cr-multi">${crSteps(2)}
    <div class="cr-row"><div><h2 class="cr-big">Choisis les <em>univers</em></h2><p class="muted cr-lead">Chaque univers choisi donne une nouvelle pub à tester.</p></div>
    ${f ? `<div class="cr-src" data-dur>${crVid(f, "cr-sv")}<span class="cr-si"><small>Pub de départ</small><b title="${esc(f.name)}">${esc(f.name)}</b><span class="cr-meta"><span class="cr-dur">—</span><i></i>${fmtSize(f.size)}</span></span><button class="btn ghost sm" onclick="crState().step=1;drawCreatives()">Changer</button></div>` : ""}</div>
    ${crWorldGrid()}
    <div class="cr-bar"><button class="btn ghost" onclick="crKeep();crState().step=1;drawCreatives()">Retour</button><span class="muted"><b>${n}</b> univers · <b>${n}</b> pub${n > 1 ? "s" : ""} à tester</span>
      <button class="btn primary cr-go" ${n ? "" : "disabled"} onclick="crKeep();crState().step=3;drawCreatives();scrollTo(0,0)">Derniers réglages →</button></div></section>`;
}
function crMulti3() {
  const c = crState();
  const names = CR_WORLDS.filter(w => c.worlds.has(w[0])).map(w => [w[1], w[4]]);
  if (c.custom.trim()) names.push(["Ton univers", "#B42A5C"]);
  return `<section class="cr-multi">${crSteps(3)}
    <h2 class="cr-big cr-center">Derniers <em>réglages</em></h2>
    <div class="card cr-narrow cr-final">
      <span class="cr-lbl">1 pub dans</span><div class="cr-chips">${names.map(([n, col]) => `<span class="cr-tag"><i style="background:${col}"></i>${esc(n)}</span>`).join("")}<button class="cr-tag add" onclick="crKeep();crState().step=2;drawCreatives()">+ Ajouter</button></div>
      ${crSettings(true)}
      <div class="cr-foot"><span class="muted">${crCost(names.length)} · une génération à la fois</span>
        <span class="row"><button class="btn ghost" onclick="crKeep();crState().step=2;drawCreatives()">Retour</button><button class="btn cr-launch" onclick="crLaunch()">✦ Lancer le multivers</button></span></div>
    </div></section>`;
}
function crEmpty() {
  return `<div class="card cr-empty"><span class="cr-up"><svg viewBox="0 0 24 24"><path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z"/></svg></span><b>Aucune créa pour l’instant</b><span class="muted">Tes pubs générées arriveront ici, prêtes à planifier.</span></div>`;
}
function crMine() {
  const f = crState().filter || "all";
  return `<div class="cr-chips cr-filters">${[["all", "Toutes"], ["iter", "Créations"], ["multi", "Multivers"], ["todo", "À valider"], ["prete", "Prêtes"]].map(([k, l]) => `<button class="cr-chip ${k === f ? "on" : ""}" aria-pressed="${k === f}" onclick="crState().filter='${k}';crLoad()">${l}</button>`).join("")}</div>
    <div id="crList">${crEmpty()}</div>
    <div class="row cr-center" style="margin-top:16px"><button class="btn" onclick="crTab('iter')">Créer une créa</button><button class="btn primary" onclick="crTab('multi')">Nouveau multivers</button></div>`;
}
const CR_ST = { attente_script: ["Script en préparation", "wait"], script_pret: ["À valider", "todo"], en_cours: ["Génération en cours", "run"], prete: ["Prête", "ok"], echec: ["Échec", "err"] };
let _crTimer = 0;
async function crLoad() {
  const box = $("#crList"); if (!box) return;
  const rt = S.rt;
  let d; try { d = await rawApi(`/api/shops/${S.shop.id}/creas`); } catch (e) { box.innerHTML = `<div class="card cr-empty"><span class="muted">${esc(e.message)}</span></div>`; return; }
  if (rt !== S.rt || !document.body.contains(box)) return;
  const c = crState(), f = box.dataset.limit ? "all" : (c.filter || "all");
  document.querySelectorAll(".cr-filters .cr-chip").forEach(b => { const on = b.getAttribute("onclick").includes(`'${f}'`); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  d.creas = d.creas || [];
  let list = d.creas.filter(x => f === "all" || (f === "iter" && x.kind !== "multi") || (f === "multi" && x.kind === "multi") || (f === "todo" && x.status === "script_pret") || (f === "prete" && x.status === "prete"));
  if (box.dataset.limit) list = list.slice(0, +box.dataset.limit);
  const open = new Set([...box.querySelectorAll("details[open]")].map(x => x.dataset.id));
  box.innerHTML = list.length ? `<div class="crl">${list.map(x => crCard(x, d.kie, open.has(String(x.id)), d.claude)).join("")}</div>` : crEmpty();
  clearTimeout(_crTimer);
  const writing = d.creas.some(x => x.writing);
  if (writing || d.creas.some(x => x.status === "en_cours")) _crTimer = setTimeout(() => { if (rt === S.rt && !document.hidden) crLoad(); }, writing ? 5000 : 20000);
}
function crCard(x, kie, open, claude) {
  const [lab, cls] = CR_ST[x.status] || [x.status, ""], cost = x.cost || 840;
  const media = x.status === "prete" && x.has_video
    ? `<video class="crl-v" src="/api/creas/${x.id}/video" controls playsinline preload="metadata"></video>`
    : !x.has_src ? `<span class="crl-v crl-idea">${ic("sparkle")}</span>`
    : /\.(jpe?g|png|webp)$/i.test(x.src_name || "") ? `<img class="crl-v src" src="/api/creas/${x.id}/src" alt="">`
    : `<video class="crl-v src" src="/api/creas/${x.id}/src" muted loop playsinline autoplay preload="metadata"></video>`;
  let body = "";
  if (x.status === "attente_script") body = x.writing
    ? `<div class="crl-run"><i></i><span>Claude écrit le script en suivant le skill… environ 1 minute.</span></div>`
    : `${x.error ? `<p class="crl-err">${esc(x.error)}</p>` : ""}<p class="muted crl-hint">${claude ? `<button class="btn sm" onclick="crRewrite(${x.id})">Relancer l’écriture</button>` : `Branche Claude dans <a href="#reglages">Réglages</a> pour que le script s’écrive tout seul, ou demande-le à Claude avec le connecteur Nacrela Hub : <b>« écris les scripts de mes créas en attente »</b>.`}</p>`;
  if (x.status === "script_pret" || x.status === "echec") body = `${x.status === "echec" ? `<p class="crl-err">${esc(x.error || "La génération a échoué.")}</p>` : ""}
      <details class="crl-script" data-id="${x.id}" ${open ? "open" : ""}><summary>Voir et modifier le script</summary><textarea class="cr-field" id="crs${x.id}" rows="10">${esc(x.script || "")}</textarea>
        <span class="row"><button class="btn sm" onclick="crSaveScript(${x.id})">Enregistrer le script</button>${claude ? `<button class="btn sm ghost" onclick="crRewrite(${x.id}, true)">Réécrire avec Claude</button>` : ""}</span></details>
      <div class="crl-go"><span class="muted">${x.dur || 30} s · ${esc(x.res || "480p")} · <b>${cost} crédits Kie</b>${kie ? "" : " · ajoute ta clé Kie dans Réglages"}</span>
        <button class="btn primary" ${x.script && kie ? "" : "disabled"} onclick="crGenerate(${x.id},${cost})">${ic("sparkle")} ${x.status === "echec" ? "Relancer" : "Valider et générer"}</button></div>`;
  if (x.status === "en_cours") body = `<div class="crl-run"><i></i><span>Kie tourne la vidéo… 5 à 15 minutes. Tu peux fermer la page.</span></div>`;
  if (x.status === "prete") body = `<div class="row crl-acts"><a class="btn sm" href="/api/creas/${x.id}/video?dl=1">Télécharger</a><button class="btn sm primary" onclick="crToDrive(${x.id})">Envoyer dans la Bibliothèque</button></div>`;
  return `<article class="crl-card">${media}<div class="crl-b">
      <div class="crl-top"><span class="crl-chip ${cls}">${lab}</span><span class="crl-w">${esc(x.world_name)}</span>${x.status !== "en_cours" ? `<button class="crl-del" aria-label="Supprimer" onclick="crDel(${x.id})">${ic("trash")}</button>` : ""}</div>
      <b class="crl-t">${esc(x.product?.title || "Produit")} · ${esc(x.market || "")}${x.perso_name ? ` · ${esc(x.perso_name)}` : ""}</b>
      <small class="muted">${x.kind === "multi" ? `D’après « ${esc(x.src_name || "pub")} »` : "Ton idée"} · ${fmtDate(x.ts)}</small>
      ${x.note ? `<small class="crl-note">« ${esc(x.note)} »</small>` : ""}
      ${x.kind !== "multi" && (x.status === "attente_script" || x.status === "script_pret" || x.status === "echec") ? `<details class="crl-script crl-ideaedit" data-id="i${x.id}"><summary>Modifier mon idée</summary><textarea class="cr-field" id="cri${x.id}" rows="5">${esc(x.note || "")}</textarea>
        <button class="btn sm" onclick="crIdeaSave(${x.id})">${claude ? "Enregistrer et réécrire le script" : "Enregistrer"}</button></details>` : ""}${body}</div></article>`;
}
async function crPersos() {
  const box = $("#crPersos"); if (!box) return;
  let d; try { d = await rawApi("/api/persos"); } catch (e) { box.textContent = e.message; return; }
  if (!document.body.contains(box)) return;
  const c = crState();
  if (c.perso && !d.persos.some(p => p.id === c.perso)) c.perso = 0;
  if (!c.perso && d.persos.length) c.perso = d.persos[0].id;
  box.innerHTML = d.persos.map(p => `<button type="button" class="cr-perso ${p.id === c.perso ? "on" : ""}" aria-pressed="${p.id === c.perso}" onclick="crState().perso=${p.id};crPersos()">
      <img src="/api/persos/${p.id}/img/0" alt=""><span>${esc(p.name)}</span><i role="button" aria-label="Supprimer ${esc(p.name)}" onclick="event.stopPropagation();crPersoDel(${p.id})">×</i></button>`).join("") +
    `<label class="cr-perso add"><span class="cr-up"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span>Ajouter</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onchange="crPersoAdd(this)"></label>`;
}
async function crPersoAdd(inp) {
  const files = [...inp.files].slice(0, 3); if (!files.length) return;
  const name = (prompt("Nom du perso ?", "Mon avatar") || "Perso").slice(0, 40);
  const fd = new FormData(); files.forEach(f => fd.append("files", f, f.name)); fd.append("name", name);
  try { const r = await crUpload("/api/persos", fd, () => {}); crState().perso = r.id; toast(`Perso « ${r.name} » ajouté ✓`); crPersos(); } catch (e) { toast(e.message, true); }
}
async function crPersoDel(id) { if (!confirm("Supprimer ce perso ?")) return; try { await api("/api/persos", { method: "POST", json: { remove: id } }); if (crState().perso === id) crState().perso = 0; crPersos(); } catch (e) { toast(e.message, true); } }
async function crIdeaSave(id) { try { await api(`/api/creas/${id}/idea`, { method: "POST", json: { note: $("#cri" + id).value } }); toast("Idée modifiée ✓ Claude réécrit le script"); setTimeout(crLoad, 1500); } catch (e) { toast(e.message, true); } }
async function crRewrite(id, ask) {
  const extra = ask ? prompt("Une retouche à demander à Claude ? (facultatif)", "") : "";
  if (extra === null) return;
  try { await api(`/api/creas/${id}/rewrite`, { method: "POST", json: { extra } }); toast("Claude réécrit le script…"); setTimeout(crLoad, 1500); } catch (e) { toast(e.message, true); }
}
async function crSaveScript(id) { try { await api(`/api/creas/${id}/script`, { method: "POST", json: { script: $("#crs" + id).value } }); toast("Script enregistré ✓"); crLoad(); } catch (e) { toast(e.message, true); } }
async function crGenerate(id, cost) {
  if (!confirm(`Lancer la génération ? Ça dépense environ ${cost} crédits Kie.`)) return;
  const t = $("#crs" + id); try { if (t) await api(`/api/creas/${id}/script`, { method: "POST", json: { script: t.value } }); await api(`/api/creas/${id}/generate`, { method: "POST", json: { confirm: true } }); toast("C’est parti ✓ La vidéo arrive dans 5 à 15 min"); crLoad(); } catch (e) { toast(e.message, true); }
}
async function crDel(id) { if (!confirm("Supprimer cette créa ?")) return; try { await api(`/api/creas/${id}/delete`, { method: "POST", json: {} }); crLoad(); } catch (e) { toast(e.message, true); } }
async function crToDrive(id) { try { const r = await api(`/api/creas/${id}/to-drive`, { method: "POST", json: {} }); toast(`« ${r.name} » ajoutée à la Bibliothèque ✓`); } catch (e) { toast(e.message, true); } }

boot();

/* Drapeaux (SVG intégrés : les emojis drapeaux ne s'affichent pas sous Windows) */
const CR_FLAGS = {
  "France": '<rect width="3" height="2" fill="#ED2939"/><rect width="2" height="2" fill="#fff"/><rect width="1" height="2" fill="#002395"/>',
  "Allemagne": '<rect width="3" height="2" fill="#FFCE00"/><rect width="3" height="1.333" fill="#DD0000"/><rect width="3" height=".667" fill="#000"/>',
  "Autriche": '<rect width="3" height="2" fill="#ED2939"/><rect y=".667" width="3" height=".667" fill="#fff"/>',
  "Suisse": '<rect width="3" height="2" fill="#DA291C"/><rect x="1.3" y=".5" width=".4" height="1" fill="#fff"/><rect x="1" y=".8" width="1" height=".4" fill="#fff"/>',
  "Belgique": '<rect width="3" height="2" fill="#EF3340"/><rect width="2" height="2" fill="#FDDA24"/><rect width="1" height="2" fill="#000"/>',
  "Pays-Bas": '<rect width="3" height="2" fill="#21468B"/><rect width="3" height="1.333" fill="#fff"/><rect width="3" height=".667" fill="#AE1C28"/>',
  "Italie": '<rect width="3" height="2" fill="#CE2B37"/><rect width="2" height="2" fill="#fff"/><rect width="1" height="2" fill="#009246"/>',
  "Espagne": '<rect width="3" height="2" fill="#AA151B"/><rect y=".5" width="3" height="1" fill="#F1BF00"/>',
  "Royaume-Uni": '<rect width="3" height="2" fill="#012169"/><path d="M0 0L3 2M3 0L0 2" stroke="#fff" stroke-width=".4"/><path d="M0 0L3 2M3 0L0 2" stroke="#C8102E" stroke-width=".15"/><path d="M1.5 0V2M0 1H3" stroke="#fff" stroke-width=".6"/><path d="M1.5 0V2M0 1H3" stroke="#C8102E" stroke-width=".35"/>',
  "États-Unis": '<rect width="3" height="2" fill="#fff"/><path d="M0 .077H3M0 .385H3M0 .692H3M0 1H3M0 1.308H3M0 1.615H3M0 1.923H3" stroke="#B22234" stroke-width=".154"/><rect width="1.2" height="1.077" fill="#3C3B6E"/>'
};
function crFlag(m) { return `<svg class="cr-flag" viewBox="0 0 3 2" aria-hidden="true">${CR_FLAGS[m] || '<rect width="3" height="2" fill="#ddd"/>'}</svg>`; }
function crPick(e, btn, kind) {
  e.stopPropagation();
  const m = $("#acctMenu");
  if (!m.hidden && m.dataset.for === kind) { m.hidden = true; return; }
  const c = crState();
  const items = kind === "market"
    ? CR_MARKETS.map(x => [x, crFlag(x), x, CR_MARKET_LANG[x]])
    : (c.products || []).map(x => [x.id, x.image ? `<img class="cr-pimg" src="${esc(x.image)}" alt="">` : `<span class="cr-ph"></span>`, x.title]);
  const cur = kind === "market" ? c.market : (c.products.find(x => x.id === c.product) || c.products[0] || {}).id;
  m.dataset.for = kind;
  m.innerHTML = items.map(([v, pic, l, sub], i) => `<button role="option" aria-selected="${v === cur}" class="mi cr-opt ${v === cur ? "cur" : ""}" data-i="${i}">${pic}<span>${esc(l)}${sub ? ` <small class="cr-lang">· ${esc(sub)}</small>` : ""}</span>${v === cur ? ic("check") : ""}</button>`).join("");
  m.querySelectorAll(".cr-opt").forEach(b => b.onclick = () => { m.hidden = true; crKeep(); crSet(kind, items[+b.dataset.i][0]); });
  m.hidden = false;
  const r = btn.getBoundingClientRect();
  m.style.left = r.left + "px"; m.style.right = "auto"; m.style.width = r.width + "px";
  const h = Math.min(m.scrollHeight, 360), room = innerHeight - r.bottom - 16;
  m.style.maxHeight = "360px"; m.style.overflowY = "auto";
  m.style.top = (room >= h || r.top < h ? r.bottom + 6 : r.top - h - 6) + "px";
}
addEventListener("scroll", () => { const m = $("#acctMenu"); if (m && !m.hidden && m.dataset.for) m.hidden = true; }, { passive: true });

/* ===== Multivers : fond galaxie (étoiles qui scintillent, nébuleuses), anneau de particules, effet « warp » entre les étapes ===== */
const GX = { cv: null, ctx: null, stars: [], warp: 0, raf: 0, ring: null, t0: 0 };
function gxReduce() { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } }
function gxEnsure() {
  if (GX.cv) return;
  const cv = document.createElement("canvas"); cv.id = "gxSky"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv); GX.cv = cv; GX.ctx = cv.getContext("2d");
  const fit = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
    if (r.width < 2) return;
    cv.width = r.width * d; cv.height = r.height * d; GX.ctx.setTransform(d, 0, 0, d, 0, 0); GX.w = r.width; GX.h = r.height;
    /* nébuleuses dessinées une seule fois (hors écran), puis juste recopiées à chaque image */
    const n = document.createElement("canvas"), W = Math.ceil(r.width * 1.1), H = Math.ceil(r.height * 1.1); n.width = W / 2; n.height = H / 2;
    const x = n.getContext("2d"); x.scale(.5, .5); x.fillStyle = "#06050C"; x.fillRect(0, 0, W, H);
    const neb = (cx, cy, rad, c) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, c); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    neb(W * .22, H * .18, W * .55, "rgba(112,64,255,.16)"); neb(W * .82, H * .32, W * .45, "rgba(224,66,143,.13)"); neb(W * .55, H * .95, W * .6, "rgba(40,120,255,.12)");
    GX.neb = n; GX.nw = W; GX.nh = H;
    const want = Math.min(420, Math.round(r.width * r.height / 2600));
    if (GX.stars.length !== want) GX.stars = Array.from({ length: want }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), s: Math.random() * 1.3 + .2, tw: Math.random() * 6.28, hue: [230, 265, 300, 200][Math.random() * 4 | 0] }));
  };
  GX.fit = fit; addEventListener("resize", fit);
}
function gxFrame(t) {
  const { ctx, w, h } = GX; if (!ctx || !document.body.classList.contains("galaxy")) { GX.raf = 0; return; }
  const cx = w / 2, cy = h * .42, still = gxReduce();
  const k = still ? 0 : t / 9000;
  if (GX.neb) ctx.drawImage(GX.neb, -w * .05 + Math.sin(k) * w * .02, -h * .05 + Math.cos(k * .8) * h * .02, GX.nw, GX.nh); else { ctx.fillStyle = "#06050C"; ctx.fillRect(0, 0, w, h); }
  GX.warp *= .955; const sp = still ? 0 : .00018 + GX.warp * .02;
  for (const s of GX.stars) {
    s.z -= sp; if (s.z <= .02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
    const p = 1 / s.z, x = cx + s.x * w * .5 * p * .35, y = cy + s.y * h * .5 * p * .35;
    if (x < -20 || x > w + 20 || y < -20 || y > h + 20) { s.z = 1; continue; }
    const a = Math.min(1, (1 - s.z) * 1.4) * (still ? .8 : .55 + .45 * Math.sin(t / 700 + s.tw)), r = s.s * (1.2 - s.z);
    ctx.fillStyle = `hsla(${s.hue},90%,88%,${a})`;
    if (GX.warp > .05) { const px = cx + s.x * w * .5 / (s.z + sp * 18) * .35, py = cy + s.y * h * .5 / (s.z + sp * 18) * .35; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = r; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  }
  gxRing(t);
  GX.raf = still ? 0 : requestAnimationFrame(gxFrame);
}
function gxStart() { gxEnsure(); document.body.classList.add("galaxy"); if (!GX.neb) GX.fit(); if (!GX.raf) GX.raf = requestAnimationFrame(gxFrame); }
function gxStop() { document.body.classList.remove("galaxy"); }
function gxWarp() { GX.warp = 1; }
/* Anneau de particules qui tourne autour de la zone de dépôt (étape 1) */
function gxRing(t) {
  const el = document.querySelector(".cr-multi .cr-drop, .cr-multi .cr-pubcard"); const c = document.getElementById("gxRing");
  if (!el || !c) return;
  const ctx = c.getContext("2d"), r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  if (c.width !== Math.round(r.width * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
  if (!GX.ring) GX.ring = Array.from({ length: 260 }, (_, i) => ({ a: Math.random() * 6.283, o: (Math.random() - .5) * .16, s: Math.random() * 1.4 + .3, v: .6 + Math.random() * .8 }));
  const cx = r.width / 2, cy = r.height / 2, rx = r.width * .47, ry = r.height * .40, rot = -.08, k = gxReduce() ? 0 : t / 1000;
  for (const p of GX.ring) {
    const a = p.a + k * .55 * p.v, ex = Math.cos(a) * rx * (1 + p.o), ey = Math.sin(a) * ry * (1 + p.o);
    const x = cx + ex * Math.cos(rot) - ey * Math.sin(rot), y = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
    const front = (Math.sin(a) + 1) / 2, al = .45 + .55 * front * (.6 + .4 * Math.sin(k * 3 + p.a * 7));
    ctx.fillStyle = `rgba(${210 + front * 45 | 0},${200 + front * 30 | 0},255,${al})`;
    ctx.beginPath(); ctx.arc(x, y, p.s * (.6 + front * .8), 0, 6.283); ctx.fill();
  }
}
{
  const _draw = drawCreatives;
  drawCreatives = function () {
    const c = crState(), key = c.tab + ":" + c.step, changed = GX.key !== key;
    if (c.tab === "multi") { if (changed && GX.key && GX.key.startsWith("multi")) gxWarp(); gxStart(); } else gxStop();
    _draw();
    if (document.getElementById("crList")) crLoad();
    if (document.getElementById("crPersos")) crPersos();
    const sec = document.querySelector(".cr-multi");
    if (sec) {
      if (changed) sec.classList.add("enter");
      const drop = sec.querySelector(".cr-drop, .cr-pubcard");
      if (drop && !document.getElementById("gxRing")) { const ring = document.createElement("canvas"); ring.id = "gxRing"; ring.setAttribute("aria-hidden", "true"); drop.appendChild(ring); }
    }
    GX.key = key;
  };
  const _route = route;
  route = function () { if ((location.hash || "").slice(1) !== "multivers") { gxStop(); GX.key = ""; } return _route.apply(this, arguments); };
}

function toggleCreate(e) {
  e?.stopPropagation();
  const m = $("#mcreate"), b = $("#mtabPlus"); if (!m) return;
  m.hidden = !m.hidden; b?.setAttribute("aria-expanded", String(!m.hidden)); b?.classList.toggle("open", !m.hidden);
}
addEventListener("keydown", e => { if (e.key === "Escape" && !$("#mcreate")?.hidden) toggleCreate(); });
/* pastille Planning sur la barre du téléphone : suit celle de la barre latérale */
(() => { const s = document.getElementById("bPlan"), d = document.getElementById("bPlanM"); if (!s || !d) return;
  const sync = () => { d.hidden = s.hidden || !s.textContent.trim(); };
  new MutationObserver(sync).observe(s, { attributes: true, childList: true, characterData: true, subtree: true }); sync(); })();
