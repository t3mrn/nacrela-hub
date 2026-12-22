"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const PLATS = [["instagram","Instagram"],["tiktok","TikTok"],["youtube","YouTube"],["facebook","Facebook"],["x","X"],["threads","Threads"],["pinterest","Pinterest"]];
const PLAT_NAME = Object.fromEntries(PLATS);
const ICONS = {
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
  shop: '<path d="M4 9l1.5-5h13L20 9M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M4 9h16M9 20v-6h6v6"/>'
};
const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const PCOL = { instagram: "#D6336C", tiktok: "#111", youtube: "#E02424", facebook: "#1877F2", x: "#222", threads: "#333", pinterest: "#C8232C" };
const pdot = k => `<i class="pdot" style="background:${PCOL[k] || "#999"}">${(PLAT_NAME[k] || k)[0]}</i>`;
const S = { me: null, shop: null, folder: null, sel: new Set(), files: [] };

async function api(path, opt = {}) {
  const o = { headers: { "X-NH": "1" }, ...opt };
  if (o.json) { o.body = JSON.stringify(o.json); o.headers["Content-Type"] = "application/json"; delete o.json; }
  const r = await fetch(path, o);
  if (r.status === 401) { location.reload(); throw new Error("non connecté"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error || ("Erreur " + r.status));
  return d;
}
function toast(msg, bad) { const t = $("#toast"); t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, bad ? 6000 : 3000); }
function fmtDate(s) { if (!s) return ""; const d = new Date(s); if (isNaN(d)) return esc(s); return d.toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
function fmtSize(b) { b = +b || 0; return b > 1e9 ? (b / 1e9).toFixed(1) + " Go" : b > 1e6 ? (b / 1e6).toFixed(1) + " Mo" : Math.round(b / 1e3) + " Ko"; }
const isVideo = f => (f.mimeType || "").startsWith("video/");
const isImage = f => (f.mimeType || "").startsWith("image/");
const isFolder = f => f.mimeType === "application/vnd.google-apps.folder";
function arr(x) { if (Array.isArray(x)) return x; if (!x || typeof x !== "object") return []; for (const k of ["scheduled_posts","jobs","posts","history","data","items","results"]) if (Array.isArray(x[k])) return x[k]; return []; }

/* ---------- shell ---------- */
async function boot() {
  try { S.me = await api("/api/me"); } catch (e) { $("#view").innerHTML = `<div class="card">${esc(e.message)}</div>`; return; }
  $("#who").textContent = "Connecté : " + S.me.who;
  const saved = (() => { try { return +localStorage.getItem("nh_shop"); } catch { return 0; } })();
  S.shop = S.me.shops.find(s => s.id === saved) || S.me.shops[0];
  fillShops();
  $("#shop").onchange = e => setShop(+e.target.value);
  window.addEventListener("hashchange", route);
  document.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeSheet(); });
  route();
}
function fillShops() {
  const opts = S.me.shops.map(s => `<option value="${s.id}" ${s.id === S.shop.id ? "selected" : ""}>${esc(s.name)}</option>`).join("");
  $("#shop").innerHTML = opts;
  document.querySelectorAll(".mshop").forEach(el => el.innerHTML = opts);
}
function setShop(id) { S.shop = S.me.shops.find(s => s.id === id); S.folder = null; S.sel.clear(); try { localStorage.setItem("nh_shop", id); } catch {} fillShops(); route(); }
function route() {
  const v = (location.hash || "#bibliotheque").slice(1);
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.dataset.v === v));
  ({ bibliotheque: viewLibrary, planning: viewPlanning, publie: viewPublished, comptes: viewAccounts, reglages: viewSettings }[v] || viewLibrary)();
  window.scrollTo(0, 0);
}
function head(title, sub, actions = "") {
  return `<div class="mobile-top"><span class="logo" style="font:600 18px var(--serif)">Nacrela <em style="color:var(--wine)">Studio</em></span>
    ${S.me.shops.length > 1 ? `<select class="mshop" aria-label="Shop" onchange="setShop(+this.value)"></select>` : `<span class="tiny muted">${esc(S.shop.name)}</span>`}</div>
    <div class="head"><div><h1>${title}</h1><p class="muted">${sub}</p></div><div class="row">${actions}</div></div>`;
}
function render(html) { $("#view").innerHTML = html; fillShops(); }

/* ---------- Bibliothèque ---------- */
async function viewLibrary() {
  render(head("Bibliothèque", "Toutes les créas du dossier Drive du shop. Ajoute des vidéos ici ou directement dans Drive, elles apparaissent toutes.",
    `<button class="btn icon" onclick="viewLibrary()" aria-label="Actualiser">${ic("refresh")}</button><button class="btn primary" id="pubSel" hidden onclick="openPublish([...S.sel])">Publier la sélection</button>`) +
    `<div class="drop" id="drop"><div class="drop-ic">${ic("upload")}</div><b>Importer des créas</b><p class="muted tiny" style="margin:4px 0 10px">Depuis ton téléphone ou ton PC. Elles vont directement dans le Drive.</p>
      <label class="btn" style="margin:0;display:inline-flex">Choisir des fichiers<input type="file" id="fileIn" multiple accept="video/*,image/*" hidden></label>
      <div id="upState"></div></div>
     <div class="crumbs" id="crumbs"></div><div id="lib"><div class="empty">Chargement…</div></div>`);
  const drop = $("#drop");
  $("#fileIn").onchange = e => uploadFiles(e.target.files);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); uploadFiles(e.dataTransfer.files); };
  try {
    const d = await api(`/api/shops/${S.shop.id}/files` + (S.folder ? `?folder=${encodeURIComponent(S.folder)}` : ""));
    S.files = d.files;
    const crumbs = [`<button onclick="openFolder(null)">${esc(S.shop.name)}</button>`].concat(d.path.map(p => `/ <button onclick="openFolder('${esc(p.id)}')">${esc(p.name)}</button>`));
    $("#crumbs").innerHTML = crumbs.join(" ") + `<span class="muted tiny" style="margin-left:auto">${d.files.filter(f => !isFolder(f)).length} fichier(s)</span>`;
    if (!d.files.length) { $("#lib").innerHTML = `<div class="empty">${ic("sparkle","xl")}<p>Aucune créa ici pour l'instant.<br>Importe une vidéo ou dépose-la dans le Drive.</p></div>`; return; }
    const sorted = [...d.files].sort((a, b) => isFolder(b) - isFolder(a) || (b.createdTime || "").localeCompare(a.createdTime || ""));
    $("#lib").innerHTML = `<div class="grid">${sorted.map(tile).join("")}</div>`;
    updateSel();
  } catch (e) { $("#lib").innerHTML = `<div class="card">Impossible de lire le Drive : ${esc(e.message)}</div>`; }
}
function tile(f) {
  if (isFolder(f)) return `<button class="tile folder" onclick="openFolder('${esc(f.id)}')"><div class="th">${ic("folder","lg")}</div><div class="nm">${esc(f.name)}</div></button>`;
  const dur = f.videoMediaMetadata?.durationMillis ? Math.round(f.videoMediaMetadata.durationMillis / 1000) + " s" : "";
  return `<button class="tile ${S.sel.has(f.id) ? "sel" : ""}" data-id="${esc(f.id)}" onclick="openFile('${esc(f.id)}')">
    <div class="th" style="${f.thumbnailLink ? `background-image:url('/api/thumb/${esc(f.id)}')` : ""}">${f.thumbnailLink ? "" : ic(isVideo(f) ? "video" : "image", "lg")}
      <span class="kind">${ic(isVideo(f) ? "video" : "image")}${isVideo(f) ? "Vidéo" + (dur ? " · " + dur : "") : isImage(f) ? "Photo" : "Fichier"}</span></div>
    <div class="nm">${esc(f.name)}</div></button>`;
}
function openFolder(id) { S.folder = id; S.sel.clear(); viewLibrary(); }
function updateSel() { const b = $("#pubSel"); if (b) { b.hidden = !S.sel.size; b.textContent = `Publier la sélection (${S.sel.size})`; } }
function toggleSel(id) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); document.querySelector(`.tile[data-id="${id}"]`)?.classList.toggle("sel", S.sel.has(id)); updateSel(); }

async function uploadFiles(list) {
  if (!list || !list.length) return;
  const st = $("#upState");
  const total = [...list].reduce((a, f) => a + f.size, 0);
  st.innerHTML = `<p class="tiny" id="upTxt">Envoi de ${list.length} fichier(s), ${fmtSize(total)}…</p><div class="prog"><i id="upBar"></i></div>`;
  const fd = new FormData();
  if (S.folder) fd.append("folder", S.folder);
  [...list].forEach(f => fd.append("files", f, f.name));
  const xhr = new XMLHttpRequest();
  xhr.open("POST", `/api/shops/${S.shop.id}/upload`);
  xhr.setRequestHeader("X-NH", "1");
  xhr.upload.onprogress = e => { if (e.lengthComputable) { const p = e.loaded / e.total * 100; $("#upBar").style.width = p + "%"; if (p >= 100) $("#upTxt").textContent = "Envoi vers le Drive…"; } };
  xhr.onload = () => {
    let d = {}; try { d = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status >= 300 || d.error) { st.innerHTML = `<p class="err">${esc(d.error || "Échec de l'envoi")}</p>` + (String(d.error || "").includes("Google") ? `<p class="tiny"><a href="#reglages">Connecter Google dans Réglages</a></p>` : ""); return; }
    toast(`${d.uploaded.length} créa(s) ajoutée(s) au Drive`); viewLibrary();
  };
  xhr.onerror = () => st.innerHTML = `<p class="err">Connexion perdue pendant l'envoi.</p>`;
  xhr.send(fd);
}

function openSheet(html) { $("#sheet-body").innerHTML = html; $("#sheet").hidden = false; document.body.style.overflow = "hidden"; }
function closeSheet() { $("#sheet").hidden = true; document.body.style.overflow = ""; $("#sheet-body").innerHTML = ""; }
function openFile(id) {
  const f = S.files.find(x => x.id === id); if (!f) return;
  const media = isVideo(f) ? `<video src="/api/media/${esc(id)}" controls playsinline preload="metadata"></video>`
    : isImage(f) ? `<img class="pv" src="/api/media/${esc(id)}" alt="${esc(f.name)}">` : "";
  openSheet(`<h2 id="sheet-title" style="padding-right:30px;word-break:break-word">${esc(f.name)}</h2>${media}
    <p class="tiny muted">${fmtSize(f.size)} · ajouté ${fmtDate(f.createdTime)}${f.owners?.[0]?.displayName ? " par " + esc(f.owners[0].displayName) : ""}</p>
    <div class="row" style="margin-top:12px">
      <button class="btn primary" onclick="openPublish(['${esc(id)}'])">${ic("send")} Publier / planifier</button>
      <button class="btn" onclick="toggleSel('${esc(id)}');closeSheet()">${S.sel.has(id) ? "Retirer de la sélection" : "Ajouter à la sélection"}</button>
      <button class="btn ghost" onclick="renameFile('${esc(id)}')">Renommer</button>
      ${f.webViewLink ? `<a class="btn ghost" href="${esc(f.webViewLink)}" target="_blank" rel="noopener">Ouvrir dans Drive</a>` : ""}
    </div>
    <div id="renameBox"></div>`);
}
function renameFile(id) {
  const f = S.files.find(x => x.id === id);
  $("#renameBox").innerHTML = `<label for="rn">Nouveau nom</label><div class="row"><input id="rn" value="${esc(f.name)}" style="flex:1"><button class="btn primary" id="rnGo">Enregistrer</button></div>`;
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
      ${PLATS.map(([k, n]) => `<label for="t_${k}">${n}${k === "youtube" ? " (titre, obligatoire)" : ""}</label><input id="t_${k}" placeholder="Vide = légende par défaut">`).join("")}
      <label for="ytd">Description YouTube</label><textarea id="ytd"></textarea>
      <label for="fc">Premier commentaire</label><input id="fc">
    </details>
    <label>Quand</label>
    <div class="row"><label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:400"><input type="radio" name="when" value="now" style="width:auto"> Maintenant</label>
      <label style="margin:0;display:flex;gap:6px;align-items:center;font-weight:400"><input type="radio" name="when" value="later" checked style="width:auto"> Planifier</label></div>
    <input type="datetime-local" id="at" value="${local}" style="margin-top:8px">
    <p class="tiny muted">Heure de ${esc(S.me.timezone.replace("Europe/", ""))} (même heure qu'à Paris).</p>
    <div id="recap"></div>
    <div class="row" style="margin-top:14px"><button class="btn primary" id="goRecap">Vérifier</button><button class="btn ghost" data-close>Annuler</button></div>`);
  document.querySelectorAll("input[name=when]").forEach(r => r.onchange = () => $("#at").hidden = r.value === "now" && r.checked);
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
      try { const r = await api("/api/publish", { method: "POST", json: body }); toast(body.scheduled_at ? "Planifié ✓" : "Envoyé ✓"); S.sel.clear(); closeSheet(); location.hash = body.scheduled_at ? "#planning" : "#publie"; }
      catch (e) { b.disabled = false; b.textContent = "Réessayer"; toast(e.message, true); }
    };
  };
}

/* ---------- Planning ---------- */
function postRow(p, extra = "") {
  const plats = p.platforms ? (typeof p.platforms === "string" ? (() => { try { return JSON.parse(p.platforms); } catch { return [p.platforms]; } })() : p.platforms) : [];
  const names = p.file_names ? (() => { try { return JSON.parse(p.file_names).join(", "); } catch { return p.file_names; } })() : (p.title || p.video_title || "");
  return `<div class="item"><div class="body">
    <div class="date">${ic("clock")} ${fmtDate(p.scheduled_date || p.scheduled_at || p.created_at || p.ts)}</div>
    <div class="t" style="word-break:break-word">${esc(names || "Publication")}</div>
    ${p.caption && p.caption !== names ? `<div class="cap">${esc(p.caption)}</div>` : ""}
    <div class="chips">${plats.map(x => `<span class="chip">${pdot(x)}${esc(PLAT_NAME[x] || x)}</span>`).join("")}${p.who ? `<span class="chip">par ${esc(p.who)}</span>` : ""}${extra}</div>
  </div></div>`;
}
async function viewPlanning() {
  render(head("Planning", "Ce qui va partir, et quand. Tu peux annuler une publication tant qu'elle n'est pas partie.", `<button class="btn icon" onclick="viewPlanning()" aria-label="Actualiser">${ic("refresh")}</button>`) + `<div id="pl" class="list"><div class="empty">Chargement…</div></div>`);
  try {
    const d = await api("/api/scheduled");
    const jobs = arr(d.upload_post).filter(j => !j.user || j.user === S.shop.up_user || j.profile_username === S.shop.up_user);
    const localByJob = Object.fromEntries(d.local.filter(p => p.job_id).map(p => [p.job_id, p]));
    jobs.sort((a, b) => String(a.scheduled_date).localeCompare(String(b.scheduled_date)));
    $("#pl").innerHTML = jobs.length ? jobs.map(j => {
      const jid = j.job_id || j.id; const loc = localByJob[jid] || {};
      return postRow({ ...j, ...loc, scheduled_date: j.scheduled_date || loc.scheduled_at },
        `<button class="btn danger" style="padding:4px 12px;font-size:12.5px" onclick="cancelJob('${esc(jid)}',this)">Annuler</button>`);
    }).join("") : `<div class="empty">${ic("calendar","xl")}<p>Rien de planifié.<br>Choisis une créa dans la Bibliothèque pour la programmer.</p><a class="btn primary" href="#bibliotheque">Aller à la bibliothèque</a></div>`;
  } catch (e) { $("#pl").innerHTML = `<div class="card">${esc(e.message)}</div>`; }
}
async function cancelJob(jid, btn) {
  if (btn.dataset.ok !== "1") { btn.dataset.ok = "1"; btn.textContent = "Sûr ? Toucher encore"; return; }
  btn.disabled = true;
  try { await api(`/api/scheduled/${encodeURIComponent(jid)}`, { method: "DELETE" }); toast("Publication annulée"); viewPlanning(); } catch (e) { toast(e.message, true); btn.disabled = false; }
}

/* ---------- Publié ---------- */
async function viewPublished() {
  render(head("Publié", "Historique des envois sur les réseaux, avec les stats quand les réseaux les donnent.", `<button class="btn icon" onclick="viewPublished()" aria-label="Actualiser">${ic("refresh")}</button>`) + `<div id="pb" class="list"><div class="empty">Chargement…</div></div>`);
  try {
    const d = await api("/api/history");
    const hist = arr(d.upload_post);
    const byReq = {};
    hist.forEach(h => { const k = h.request_id || h.id; (byReq[k] ||= []).push(h); });
    const local = d.local.filter(p => p.shop_id === S.shop.id && !p.scheduled_at);
    const rows = [];
    local.forEach(p => { rows.push({ p, h: byReq[p.request_id] || [] }); delete byReq[p.request_id]; });
    Object.entries(byReq).forEach(([k, hs]) => { if (!hs[0].user || hs[0].user === S.shop.up_user || hs[0].profile_username === S.shop.up_user) rows.push({ p: { ...hs[0], platforms: hs.map(h => h.platform).filter(Boolean), request_id: k }, h: hs }); });
    $("#pb").innerHTML = rows.length ? rows.map(({ p, h }) => {
      const st = h.map(x => { const ok = x.success ?? (x.status ? /success|complete|published/i.test(x.status) : null);
        const link = x.post_url || x.url; return `<span class="chip ${ok === true ? "ok" : ok === false ? "err" : ""}">${esc(PLAT_NAME[x.platform] || x.platform || "")} ${ok === false ? "échec" : ""}${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">voir</a>` : ""}</span>`; }).join("");
      return postRow(p, st + (p.request_id ? `<button class="btn" style="padding:4px 12px;font-size:12.5px" onclick="loadStats('${esc(p.request_id)}',this)">Stats</button>` : "")) + `<div id="st_${esc(p.request_id || "")}"></div>`;
    }).join("") : `<div class="empty">${ic("send","xl")}<p>Encore rien de publié.</p></div>`;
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
  render(head("Comptes", "Les réseaux connectés pour chaque shop. Un shop = ses propres comptes + son propre dossier Drive.",
    `<button class="btn" onclick="newShop()">${ic("plus")} Nouveau shop</button>`) + `<div id="ac"><div class="empty">Chargement…</div></div><div id="ns"></div>`);
  try {
    const d = await api(`/api/shops/${S.shop.id}/accounts`);
    const soc = d.profile?.social_accounts || {};
    const connected = PLATS.filter(([k]) => soc[k]).map(([k]) => k);
    $("#ac").innerHTML = `<div class="card"><h2>${esc(S.shop.name)}</h2>
      ${PLATS.map(([k, n]) => { const a = soc[k]; const nm = a && typeof a === "object" ? (a.handle || a.username || a.display_name || a.name || "") : (typeof a === "string" ? a : "");
        return `<div class="net"><span class="row" style="gap:10px">${pdot(k)}<b>${n}</b> ${nm ? `<span class="muted">${esc(nm.startsWith("@") ? nm : "@" + nm)}</span>` : ""}</span>${a ? `<span class="chip ok">Connecté</span>` : `<span class="chip">Pas connecté</span>`}</div>`; }).join("")}
      <div class="row" style="margin-top:14px"><button class="btn primary" onclick="connectNets(this)">${ic("link")} Connecter / gérer les réseaux</button></div>
      <p class="tiny muted">Ouvre la page sécurisée d'Upload-Post : tu te connectes à chaque réseau là-bas (on ne voit jamais tes mots de passe).</p></div>
      <div class="card"><h3>Stats des comptes</h3><div id="accStats"><button class="btn" onclick="accStats(${JSON.stringify(connected).replace(/"/g, "&quot;")})">Charger les stats</button></div></div>
      <div class="card"><h3>Bios et photos de profil</h3><p class="muted" style="margin:0">Les réseaux ne laissent pas les outils externes changer la bio ou la photo de profil. Ça se fait dans chaque appli. Ici on gère tout le reste : créas, planning, publication, stats.</p></div>`;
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
  $("#ns").innerHTML = `<div class="card"><h3>Nouveau shop</h3><p class="muted tiny">Crée un espace séparé : ses propres réseaux et son propre dossier dans le Drive. ${S.me.google_connected ? "" : "<b>Il faut d'abord connecter Google dans Réglages.</b>"}</p>
    <label for="nsn">Nom de la marque</label><input id="nsn" placeholder="Ex. Polark Paris"><div class="row" style="margin-top:12px"><button class="btn primary" id="nsGo">Créer</button></div></div>`;
  $("#nsGo").onclick = async () => { const b = $("#nsGo"); b.disabled = true;
    try { const d = await api("/api/shops", { method: "POST", json: { name: $("#nsn").value } }); S.me.shops = d.shops; setShop(d.shops[d.shops.length - 1].id); location.hash = "#comptes"; toast("Shop créé. Connecte ses réseaux."); }
    catch (e) { toast(e.message, true); b.disabled = false; } };
}

/* ---------- Réglages ---------- */
async function viewSettings() {
  const m = S.me = await api("/api/me");
  render(head("Réglages", "Connexions et infos techniques.") + `
    <div class="card"><h2>Import depuis le téléphone / PC</h2>
      ${m.google_connected ? `<p><span class="chip ok">Google connecté</span> Les imports vont dans le Drive.</p>` :
      `<p class="muted">Pour envoyer des fichiers dans le Drive depuis ce site, il faut relier un compte Google une fois. ${m.google_client ? "" : "D'abord, colle l'ID client et le secret Google (créés dans Google Cloud)."}</p>`}
      ${m.google_client ? `<a class="btn ${m.google_connected ? "" : "primary"}" href="/google/connect">${ic("google")} ${m.google_connected ? "Reconnecter Google" : "Connecter Google"}</a>` : ""}
      <details ${m.google_client ? "" : "open"} style="margin-top:12px"><summary class="tiny">ID client Google</summary>
        <label for="gid">ID client</label><input id="gid" placeholder="xxxx.apps.googleusercontent.com" autocomplete="off">
        <label for="gsec">Secret client</label><input id="gsec" type="password" autocomplete="off">
        <p class="tiny muted">URI de redirection à mettre dans Google Cloud : <code>${esc(m.redirect_uri)}</code></p>
        <button class="btn" id="gSave">Enregistrer</button></details>
      ${m.google_connected ? `<div class="row" style="margin-top:12px"><button class="btn ghost" onclick="newFolder(this)">Créer un nouveau dossier Drive pour ce shop</button></div>
        <p class="tiny muted">Seulement si l'import échoue sur le dossier actuel : un dossier créé par l'appli accepte toujours les imports.</p>` : ""}
    </div>
    <div class="card"><h2>Mon code d'accès</h2><p class="muted">${m.has_code ? "Ton code perso est actif." : "Choisis un code facile à retenir pour te connecter (au lieu du long jeton)."} Chacun choisit le sien, il est enregistré chiffré.</p>
      <label for="mc">Nouveau code</label><div class="row"><input id="mc" type="password" inputmode="text" autocomplete="new-password" style="flex:1;min-width:0"><button class="btn primary" id="mcGo">Enregistrer</button></div></div>
    <div class="card"><h2>Claude</h2><p class="muted">Le même serveur est branché à Claude (connecteur « Nacrela Hub ») : tu peux aussi lui demander de publier, planifier ou sortir les stats.</p>
      <p class="tiny">Adresse du connecteur : <code>${esc(m.mcp_url)}</code></p></div>
    <div class="card"><h2>Journal</h2><div id="jr" class="tiny muted">Chargement…</div></div>`);
  $("#mcGo").onclick = async () => { try { await api("/api/my-code", { method: "POST", json: { code: $("#mc").value } }); toast("Code enregistré ✓"); $("#mc").value = ""; } catch (e) { toast(e.message, true); } };
  $("#gSave").onclick = async () => { try { await api("/api/google/client", { method: "POST", json: { client_id: $("#gid").value, client_secret: $("#gsec").value } }); toast("Enregistré"); viewSettings(); } catch (e) { toast(e.message, true); } };
  try { const j = await api("/api/journal"); $("#jr").innerHTML = j.slice(0, 40).map(r => `<div>${fmtDate(r.ts)} · <b>${esc(r.who)}</b> · ${esc(r.action)}</div>`).join("") || "Vide."; } catch (e) { $("#jr").textContent = e.message; }
}
async function newFolder(btn) {
  btn.disabled = true;
  try { await api(`/api/shops/${S.shop.id}/new-folder`, { method: "POST" }); S.me = await api("/api/me"); S.shop = S.me.shops.find(s => s.id === S.shop.id); toast("Nouveau dossier créé"); } catch (e) { toast(e.message, true); btn.disabled = false; }
}

boot();
