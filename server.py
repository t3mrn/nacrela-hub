"""Nacrela Hub: MCP server that lets Claude read the shared Google Drive and
publish / schedule creatives on the brand's social accounts via Upload-Post."""
import contextvars
import datetime as dt
import hmac
import io
import json
import os
import sqlite3
import tempfile
from pathlib import Path

import uvicorn
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from upload_post import UploadPostClient

BASE = Path(os.environ.get("HUB_HOME", "/opt/nacrela-hub"))
SECRETS = BASE / "secrets"
DOMAIN = os.environ["HUB_DOMAIN"]
TZ_DEFAULT = os.environ.get("HUB_TIMEZONE", "Europe/Berlin")
DB = BASE / "data" / "journal.sqlite"
WHO = contextvars.ContextVar("who", default="?")
TOKENS = json.loads((SECRETS / "tokens.json").read_text())  # {"teo": "...", "pote": "..."}
CFG_FILE = SECRETS / "config.json"
CONFIGURED = CFG_FILE.exists() and (SECRETS / "google.json").exists()
if CONFIGURED:
    CFG = json.loads(CFG_FILE.read_text())
    UP_USER = CFG["upload_post_user"]
    DRIVE_ROOT = CFG.get("drive_root_folder_id", "")
    up = UploadPostClient(api_key=CFG["upload_post_api_key"])
    _creds = service_account.Credentials.from_service_account_file(
        str(SECRETS / "google.json"), scopes=["https://www.googleapis.com/auth/drive"])
    drive = build("drive", "v3", credentials=_creds, cache_discovery=False)

DB.parent.mkdir(parents=True, exist_ok=True)
with sqlite3.connect(DB) as c:
    c.execute("create table if not exists journal(ts text, who text, action text, detail text)")


def log(action: str, detail) -> None:
    with sqlite3.connect(DB) as c:
        c.execute("insert into journal values(?,?,?,?)",
                  (dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), WHO.get(), action,
                   json.dumps(detail, ensure_ascii=False)[:4000]))


mcp = FastMCP(
    "Nacrela Hub",
    instructions=(
        "Outils de la marque Nacrela Studio. Drive partagé des créas + publication sur les réseaux "
        "(Instagram, Facebook, TikTok, YouTube, X) via Upload-Post. Snapchat n'est pas géré ici. "
        "Avant de publier ou planifier, toujours récapituler (fichier, réseaux, texte, heure) et "
        "attendre un oui explicite de l'utilisateur. Heures en Europe/Berlin par défaut."),
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(
        enable_dns_rebinding_protection=True, allowed_hosts=[DOMAIN, f"{DOMAIN}:443", "127.0.0.1:8000"],
        allowed_origins=[f"https://{DOMAIN}"]),
)

FIELDS = "id,name,mimeType,size,modifiedTime,parents,webViewLink,thumbnailLink"


def _q(**kw):
    return dict(supportsAllDrives=True, **kw)


# ---------------- Google Drive ----------------
@mcp.tool()
def drive_list(folder_id: str = "", query: str = "") -> dict:
    """Liste les fichiers et sous-dossiers d'un dossier du Drive partagé (racine si folder_id vide).
    query = texte à chercher dans le nom (optionnel)."""
    fid = folder_id or DRIVE_ROOT
    q = ["trashed=false"]
    if fid:
        q.append(f"'{fid}' in parents")
    if query:
        q.append("name contains '" + query.replace("'", "\\'") + "'")
    res = drive.files().list(q=" and ".join(q), fields=f"files({FIELDS})", pageSize=200, orderBy="folder,name",
                             **_q(includeItemsFromAllDrives=True)).execute()
    return {"folder_id": fid, "files": res.get("files", [])}


@mcp.tool()
def drive_create_folder(name: str, parent_id: str = "") -> dict:
    """Crée un dossier dans le Drive (dans parent_id, ou à la racine partagée)."""
    f = drive.files().create(body={"name": name, "mimeType": "application/vnd.google-apps.folder",
                                   "parents": [parent_id or DRIVE_ROOT]}, fields="id,name", **_q()).execute()
    log("drive_create_folder", f)
    return f


@mcp.tool()
def drive_move(file_id: str, to_folder_id: str) -> dict:
    """Déplace un fichier vers un autre dossier (pour trier les créas)."""
    cur = drive.files().get(fileId=file_id, fields="parents,name", **_q()).execute()
    f = drive.files().update(fileId=file_id, addParents=to_folder_id,
                             removeParents=",".join(cur.get("parents", [])), fields="id,name,parents", **_q()).execute()
    log("drive_move", f)
    return f


@mcp.tool()
def drive_rename(file_id: str, new_name: str) -> dict:
    """Renomme un fichier ou dossier du Drive."""
    f = drive.files().update(fileId=file_id, body={"name": new_name}, fields="id,name", **_q()).execute()
    log("drive_rename", f)
    return f


def _download(file_id: str) -> Path:
    meta = drive.files().get(fileId=file_id, fields="name,mimeType,size", **_q()).execute()
    d = Path(tempfile.mkdtemp(dir=BASE / "data"))
    p = d / meta["name"].replace("/", "_")
    with io.FileIO(p, "wb") as fh:
        dl = MediaIoBaseDownload(fh, drive.files().get_media(fileId=file_id, **_q()), chunksize=32 * 1024 * 1024)
        done = False
        while not done:
            _, done = dl.next_chunk()
    return p


# ---------------- Réseaux (Upload-Post) ----------------
@mcp.tool()
def social_accounts() -> dict:
    """Montre les comptes sociaux connectés au profil Upload-Post de la marque."""
    return up.list_users()


@mcp.tool()
def publish(file_ids: list[str], platforms: list[str], caption: str = "",
            scheduled_at: str = "", timezone: str = "",
            titles: dict[str, str] | None = None, youtube_description: str = "",
            tiktok_privacy: str = "", first_comment: str = "", move_to_folder_id: str = "") -> dict:
    """Publie (ou planifie) une créa du Drive sur les réseaux.
    file_ids: 1 vidéo, ou 1 à 10 photos (carrousel).
    platforms: parmi instagram, facebook, tiktok, youtube, x, threads, pinterest.
    caption: texte par défaut. titles: texte par réseau, ex {"tiktok":"...","youtube":"..."} (YouTube exige un titre).
    scheduled_at: date/heure ISO sans fuseau ex 2026-12-24T17:00 (vide = maintenant). timezone: défaut Europe/Berlin.
    tiktok_privacy: PUBLIC_TO_EVERYONE, SELF_ONLY... (vide = réglage du compte).
    move_to_folder_id: dossier Drive où ranger le fichier une fois envoyé (ex. dossier 'Publié').
    À appeler seulement après un oui explicite de l'utilisateur sur le récap."""
    if not file_ids or not platforms:
        return {"error": "file_ids et platforms sont obligatoires"}
    paths = [_download(f) for f in file_ids]
    kw = {"async_upload": True}
    for k, v in (titles or {}).items():
        kw[f"{k}_title"] = v
    if youtube_description:
        kw["youtube_description"] = youtube_description
    if tiktok_privacy:
        kw["privacy_level"] = tiktok_privacy
    if first_comment:
        kw["first_comment"] = first_comment
    if scheduled_at:
        kw["scheduled_date"] = scheduled_at
        kw["timezone"] = timezone or TZ_DEFAULT
    is_video = paths[0].suffix.lower() in {".mp4", ".mov", ".m4v", ".webm"}
    try:
        if is_video:
            if len(paths) != 1:
                return {"error": "une seule vidéo par publication"}
            res = up.upload_video(str(paths[0]), title=caption or None, user=UP_USER, platforms=platforms, **kw)
        else:
            res = up.upload_photos([str(p) for p in paths], title=caption or None, user=UP_USER,
                                   platforms=platforms, **kw)
    finally:
        for p in paths:
            p.unlink(missing_ok=True)
            try:
                p.parent.rmdir()
            except OSError:
                pass
    log("publish", {"files": file_ids, "platforms": platforms, "scheduled_at": scheduled_at, "result": res})
    if move_to_folder_id:
        for f in file_ids:
            drive_move(f, move_to_folder_id)
    return res


@mcp.tool()
def post_status(request_id: str = "", job_id: str = "") -> dict:
    """Statut d'une publication (request_id) ou d'une publication planifiée (job_id)."""
    return up.get_job_status(job_id) if job_id else up.get_status(request_id)


@mcp.tool()
def scheduled_list() -> dict:
    """Liste les publications planifiées."""
    return up.list_scheduled()


@mcp.tool()
def scheduled_cancel(job_id: str) -> dict:
    """Annule une publication planifiée. Seulement après accord explicite de l'utilisateur."""
    r = up.cancel_scheduled(job_id)
    log("scheduled_cancel", {"job_id": job_id, "result": r})
    return r


@mcp.tool()
def history(page: int = 1, limit: int = 20) -> dict:
    """Historique des publications envoyées."""
    return up.get_history(page=page, limit=limit)


@mcp.tool()
def account_stats(platforms: list[str], facebook_page_id: str = "") -> dict:
    """Stats des comptes (abonnés, vues, portée...) pour instagram, tiktok, youtube, facebook, x."""
    return up.get_analytics(UP_USER, platforms=platforms, page_id=facebook_page_id or None)


@mcp.tool()
def post_stats(request_id: str, platform: str = "") -> dict:
    """Stats d'une publication précise (vues, likes, commentaires...)."""
    return up.get_post_analytics(request_id, platform=platform or None)


@mcp.tool()
def best_times(platform: str) -> dict:
    """Meilleures heures de publication suggérées pour un réseau."""
    return up.get_best_times(UP_USER, platform)


@mcp.tool()
def journal(limit: int = 30) -> list[dict]:
    """Journal des actions faites via ce serveur (qui a publié/planifié/trié quoi)."""
    with sqlite3.connect(DB) as c:
        rows = c.execute("select ts,who,action,detail from journal order by ts desc limit ?", (limit,)).fetchall()
    return [{"ts": a, "who": b, "action": d0, "detail": e} for a, b, d0, e in rows]


# ---------------- Page de configuration (une seule fois, depuis le téléphone) ----------------
SETUP_HTML = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>Nacrela Hub</title><style>body{font-family:system-ui;max-width:560px;margin:24px auto;padding:0 16px;color:#3A161C}
label{display:block;margin-top:16px;font-weight:600}input,textarea{width:100%;padding:10px;font-size:16px;box-sizing:border-box;border:1px solid #ccc;border-radius:8px}
button{margin-top:20px;width:100%;padding:14px;font-size:17px;background:#6A2931;color:#fff;border:0;border-radius:999px}
small{color:#777}code{word-break:break-all;background:#f3ece2;padding:2px 4px}</style>
<h1>Nacrela Hub</h1>{BODY}"""
SETUP_FORM = """<form method=post enctype=multipart/form-data>
<label>Clé API Upload-Post</label><input name=api_key required autocomplete=off>
<label>Nom du profil Upload-Post</label><input name=up_user required placeholder="ex. nacrela">
<label>Fichier JSON du compte de service Google</label><input type=file name=google accept=".json,application/json" required>
<label>ID du dossier Drive des créas</label><input name=folder placeholder="la fin du lien du dossier">
<small>Le lien ressemble à drive.google.com/drive/folders/<b>XXXX</b> : colle XXXX ou le lien entier.</small>
<button>Enregistrer</button></form>"""


async def setup_page(scope, receive, send):
    from starlette.requests import Request
    from starlette.responses import HTMLResponse
    req = Request(scope, receive)
    code_file = SECRETS / "setup_code"
    ok_code = code_file.exists() and hmac.compare_digest(code_file.read_text().strip(), req.query_params.get("code", ""))
    if CONFIGURED or not ok_code:
        await HTMLResponse(SETUP_HTML.replace("{BODY}", "<p>Page fermée.</p>"), status_code=404)(scope, receive, send)
        return
    if req.method == "POST":
        form = await req.form()
        try:
            gj = json.loads((await form["google"].read()).decode())
            assert gj.get("type") == "service_account" and gj.get("private_key")
        except Exception:
            await HTMLResponse(SETUP_HTML.replace("{BODY}", ("<p>Le fichier Google n'est pas un JSON de compte de service.</p>" + SETUP_FORM)))(scope, receive, send)
            return
        folder = str(form.get("folder", "")).strip().rstrip("/").split("/")[-1].split("?")[0]
        (SECRETS / "google.json").write_text(json.dumps(gj))
        CFG_FILE.write_text(json.dumps({"upload_post_api_key": str(form["api_key"]).strip(),
                                         "upload_post_user": str(form["up_user"]).strip(),
                                         "drive_root_folder_id": folder}))
        for f in (SECRETS / "google.json", CFG_FILE):
            f.chmod(0o600)
        code_file.unlink(missing_ok=True)
        toks = "".join(f"<p><b>{n}</b> : <code>{t}</code></p>" for n, t in TOKENS.items())
        body = (f"<p>C'est enregistré. Le serveur redémarre.</p><p>Adresse du connecteur : <code>https://{DOMAIN}/mcp</code></p>"
                f"<p>Compte de service à inviter sur le dossier Drive (Éditeur) : <code>{gj.get('client_email')}</code></p>"
                f"<p>Jetons (un par personne, à garder secret) :</p>{toks}")
        await HTMLResponse(SETUP_HTML.replace("{BODY}", body))(scope, receive, send)
        import threading
        threading.Timer(1.5, lambda: os._exit(0)).start()  # systemd relance avec la config
        return
    await HTMLResponse(SETUP_HTML.replace("{BODY}", SETUP_FORM))(scope, receive, send)


# ---------------- Auth (jeton par personne) ----------------
async def _send_text(send, status, body, ctype=b"text/plain"):
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", ctype)]})
    await send({"type": "http.response.body", "body": body})


def with_auth(app):
    async def wrapped(scope, receive, send):
        if scope["type"] != "http":
            await app(scope, receive, send)
            return
        path = scope.get("path", "")
        if path == "/health":
            await _send_text(send, 200, b"ok" if CONFIGURED else b"not configured")
            return
        if path == "/setup":
            await setup_page(scope, receive, send)
            return
        if not CONFIGURED:
            await _send_text(send, 503, b'{"error":"not configured"}', b"application/json")
            return
        hdr = dict(scope.get("headers") or []).get(b"authorization", b"").decode()
        tok = hdr[7:].strip() if hdr.lower().startswith("bearer ") else ""
        if not tok:  # fallback: jeton dans l'URL (?token=...), pour les clients sans en-tete
            from urllib.parse import parse_qs
            tok = (parse_qs(scope.get("query_string", b"").decode()).get("token") or [""])[0]
        who = next((n for n, t in TOKENS.items() if tok and hmac.compare_digest(t, tok)), None)
        if not who:
            await _send_text(send, 401, b'{"error":"unauthorized"}', b"application/json")
            return
        WHO.set(who)
        await app(scope, receive, send)
    return wrapped


if __name__ == "__main__":
    uvicorn.run(with_auth(mcp.streamable_http_app()), host="127.0.0.1", port=8000, proxy_headers=True,
                forwarded_allow_ips="127.0.0.1")
