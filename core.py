"""Shared state for Nacrela Hub: config, Google Drive, Upload-Post, database, shops."""
import contextvars
import datetime as dt
import io
import json
import os
import re
import sqlite3
import tempfile
import threading
from pathlib import Path

from google.oauth2 import service_account
from google.oauth2.credentials import Credentials as UserCredentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload, MediaIoBaseDownload
from upload_post import UploadPostClient

BASE = Path(os.environ.get("HUB_HOME", "/opt/nacrela-hub"))
SECRETS = BASE / "secrets"
DATA = BASE / "data"
DOMAIN = os.environ["HUB_DOMAIN"]  # MCP domain, e.g. mcp.nacrelastudio.com
STUDIO_DOMAIN = os.environ.get("HUB_STUDIO_DOMAIN", "studio." + DOMAIN.split(".", 1)[-1])
TZ_DEFAULT = os.environ.get("HUB_TIMEZONE", "Europe/Berlin")
DB = DATA / "journal.sqlite"
WHO = contextvars.ContextVar("who", default="?")
TOKENS = json.loads((SECRETS / "tokens.json").read_text())  # {"teo": "...", "pote": "..."}
CFG_FILE = SECRETS / "config.json"
OAUTH_CLIENT_FILE = SECRETS / "google_oauth_client.json"
OAUTH_TOKEN_FILE = SECRETS / "google_oauth_token.json"
CONFIGURED = CFG_FILE.exists() and (SECRETS / "google.json").exists()
DRIVE_SCOPE_USER = ["https://www.googleapis.com/auth/drive"]  # accès au dossier commun partagé (pas seulement aux fichiers créés par le site)
FOLDER_MIME = "application/vnd.google-apps.folder"
FIELDS = "id,name,mimeType,size,modifiedTime,createdTime,parents,webViewLink,thumbnailLink,videoMediaMetadata,owners(displayName,emailAddress),appProperties"

CFG: dict = {}
up = None
drive = None
sa_creds = None
if CONFIGURED:
    CFG = json.loads(CFG_FILE.read_text())
    up = UploadPostClient(api_key=CFG["upload_post_api_key"])
    sa_creds = service_account.Credentials.from_service_account_file(
        str(SECRETS / "google.json"), scopes=["https://www.googleapis.com/auth/drive"])
    class _TLDrive:
        """googleapiclient n'est pas thread-safe : un client par thread (sinon crash sous charge)."""
        _tl = threading.local()
        def __getattr__(self, name):
            d = getattr(self._tl, "d", None)
            if d is None:
                d = self._tl.d = build("drive", "v3", credentials=sa_creds, cache_discovery=False)
            return getattr(d, name)
    drive = _TLDrive()
SA_EMAIL = json.loads((SECRETS / "google.json").read_text()).get("client_email", "") if CONFIGURED else ""

DATA.mkdir(parents=True, exist_ok=True)
_db_lock = threading.Lock()


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def db():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    return c


with db() as c:
    c.execute("create table if not exists journal(ts text, who text, action text, detail text)")
    c.execute("create table if not exists shops(id integer primary key, name text, up_user text, folder_id text, created text)")
    c.execute("create table if not exists sessions(sid text primary key, who text, expires text)")
    c.execute("create table if not exists posts(id integer primary key, ts text, who text, shop_id int, file_ids text, "
              "file_names text, platforms text, caption text, scheduled_at text, timezone text, request_id text, job_id text, result text)")
    if CONFIGURED and not c.execute("select 1 from shops").fetchone():
        c.execute("insert into shops(name, up_user, folder_id, created) values(?,?,?,?)",
                  ("Nacrela Studio", CFG.get("upload_post_user", "default"), CFG.get("drive_root_folder_id", ""), now()))


def log(action: str, detail) -> None:
    with db() as c:
        c.execute("insert into journal values(?,?,?,?)",
                  (now(), WHO.get(), action, json.dumps(detail, ensure_ascii=False, default=str)[:4000]))


# ---------------- shops ----------------
def shops() -> list[dict]:
    with db() as c:
        return [dict(r) for r in c.execute("select * from shops order by id")]


def shop(shop_id: int | None = None) -> dict:
    with db() as c:
        r = (c.execute("select * from shops where id=?", (shop_id,)).fetchone() if shop_id
             else c.execute("select * from shops order by id limit 1").fetchone())
    if not r:
        raise ValueError("shop introuvable")
    return dict(r)


def update_shop(shop_id: int, **kw) -> None:
    sets = ",".join(f"{k}=?" for k in kw)
    with db() as c:
        c.execute(f"update shops set {sets} where id=?", (*kw.values(), shop_id))


def slug(s: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_]+", "_", s.strip().lower()).strip("_")
    return s[:40] or "shop"


# ---------------- Drive (service account: read, move, rename) ----------------
def _q(**kw):
    return dict(supportsAllDrives=True, **kw)


def list_folder(folder_id: str, query: str = "") -> list[dict]:
    q = ["trashed=false", f"'{folder_id}' in parents"]
    if query:
        q.append("name contains '" + query.replace("\\", "").replace("'", "\\'") + "'")
    out, token = [], None
    while True:
        res = drive.files().list(q=" and ".join(q), fields=f"nextPageToken,files({FIELDS})", pageSize=200,
                                 orderBy="folder,modifiedTime desc", pageToken=token,
                                 **_q(includeItemsFromAllDrives=True)).execute()
        out += res.get("files", [])
        token = res.get("nextPageToken")
        if not token or len(out) > 1000:
            return out


def file_meta(file_id: str) -> dict:
    return drive.files().get(fileId=file_id, fields=FIELDS, **_q()).execute()


def download(file_id: str) -> Path:
    meta = drive.files().get(fileId=file_id, fields="name", **_q()).execute()
    d = Path(tempfile.mkdtemp(dir=DATA))
    p = d / meta["name"].replace("/", "_")
    with io.FileIO(p, "wb") as fh:
        dl = MediaIoBaseDownload(fh, drive.files().get_media(fileId=file_id, **_q()), chunksize=32 * 1024 * 1024)
        done = False
        while not done:
            _, done = dl.next_chunk()
    return p


_tok_lock = threading.Lock()
def sa_token() -> str:
    from google.auth.transport.requests import Request
    with _tok_lock:
        if not sa_creds.valid:
            sa_creds.refresh(Request())
        return sa_creds.token


# ---------------- Drive (user OAuth, drive.file: uploads + app folders) ----------------
def oauth_client() -> dict | None:
    return json.loads(OAUTH_CLIENT_FILE.read_text()) if OAUTH_CLIENT_FILE.exists() else None


def user_drive():
    if not OAUTH_TOKEN_FILE.exists() or not oauth_client():
        return None
    cl = oauth_client()
    tok = json.loads(OAUTH_TOKEN_FILE.read_text())
    creds = UserCredentials(None, refresh_token=tok["refresh_token"], token_uri="https://oauth2.googleapis.com/token",
                            client_id=cl["client_id"], client_secret=cl["client_secret"], scopes=DRIVE_SCOPE_USER)
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def google_ok() -> bool:
    """Connecté avec le bon niveau d'accès (Drive complet) ?"""
    try:
        tok = json.loads(OAUTH_TOKEN_FILE.read_text())
    except Exception:
        return False
    return "https://www.googleapis.com/auth/drive" in (tok.get("scope") or "").split()


def create_app_folder(name: str) -> str:
    """Folder owned by the user (via OAuth), shared with the service account so it can read it."""
    ud = user_drive()
    if not ud:
        raise RuntimeError("Google n'est pas connecté (Réglages → Connecter Google).")
    f = ud.files().create(body={"name": name, "mimeType": FOLDER_MIME}, fields="id").execute()
    if SA_EMAIL:
        ud.permissions().create(fileId=f["id"], sendNotificationEmail=False,
                                body={"type": "user", "role": "writer", "emailAddress": SA_EMAIL}).execute()
    # l'équipe (Téo, Jules) a aussi accès directement au dossier dans son Google Drive
    for em in CFG.get("team_emails", ["j.lelay2507@gmail.com"]):
        try:
            ud.permissions().create(fileId=f["id"], sendNotificationEmail=True,
                                    body={"type": "user", "role": "writer", "emailAddress": em}).execute()
        except Exception as e:  # déjà propriétaire ou adresse invalide : on continue
            log("share_folder_error", {"email": em, "error": str(e)[:200]})
    return f["id"]


def upload_to_drive(path: Path, name: str, folder_id: str, mime: str | None) -> dict:
    ud = user_drive()
    if not ud:
        raise RuntimeError("Google n'est pas connecté (Réglages → Connecter Google).")
    media = MediaFileUpload(str(path), mimetype=mime or None, resumable=True, chunksize=16 * 1024 * 1024)
    body = {"name": name, "parents": [folder_id], "appProperties": {"nh_who": WHO.get()}}
    req = ud.files().create(body=body, media_body=media, fields="id,name", supportsAllDrives=True)
    resp = None
    while resp is None:
        _, resp = req.next_chunk()
    return resp


# ---------------- Publishing ----------------
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm"}


def do_publish(shop_row: dict, file_ids: list[str], platforms: list[str], caption: str = "",
               scheduled_at: str = "", timezone: str = "", titles: dict | None = None,
               youtube_description: str = "", tiktok_privacy: str = "", first_comment: str = "",
               move_to_folder_id: str = "") -> dict:
    if not file_ids or not platforms:
        return {"error": "file_ids et platforms sont obligatoires"}
    metas = [file_meta(f) for f in file_ids]
    names = [m["name"] for m in metas]
    if "youtube" in platforms:
        # YouTube range automatiquement en Short une vidéo verticale (ou carrée) de 3 min max : on vérifie avant d'envoyer
        vm = metas[0].get("videoMediaMetadata") or {}
        w, h, ms = int(vm.get("width") or 0), int(vm.get("height") or 0), int(vm.get("durationMillis") or 0)
        if (w and h and w > h) or ms > 180000:
            return {"error": "Pour YouTube, la vidéo doit être verticale (ou carrée) et durer 3 min max, sinon elle partirait en vidéo classique et pas en Short."}
    paths = [download(f) for f in file_ids]
    kw = {"async_upload": True}
    titles = dict(titles or {})
    if "youtube" in platforms and not titles.get("youtube"):
        titles["youtube"] = (caption or names[0].rsplit(".", 1)[0]).strip()[:100]
    for k, v in (titles or {}).items():
        if v:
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
    is_video = paths[0].suffix.lower() in VIDEO_EXT
    try:
        if is_video:
            if len(paths) != 1:
                return {"error": "une seule vidéo par publication"}
            res = up.upload_video(str(paths[0]), title=caption or None, user=shop_row["up_user"], platforms=platforms, **kw)
        else:
            res = up.upload_photos([str(p) for p in paths], title=caption or None, user=shop_row["up_user"],
                                   platforms=platforms, **kw)
    finally:
        for p in paths:
            p.unlink(missing_ok=True)
            try:
                p.parent.rmdir()
            except OSError:
                pass
    with db() as c:
        c.execute("insert into posts(ts,who,shop_id,file_ids,file_names,platforms,caption,scheduled_at,timezone,request_id,job_id,result) "
                  "values(?,?,?,?,?,?,?,?,?,?,?,?)",
                  (now(), WHO.get(), shop_row["id"], json.dumps(file_ids), json.dumps(names, ensure_ascii=False),
                   json.dumps(platforms), caption, scheduled_at, timezone or (TZ_DEFAULT if scheduled_at else ""),
                   str(res.get("request_id") or ""), str(res.get("job_id") or ""),
                   json.dumps(res, ensure_ascii=False, default=str)[:4000]))
    log("publish", {"shop": shop_row["name"], "files": names, "platforms": platforms, "scheduled_at": scheduled_at})
    if move_to_folder_id:
        for f in file_ids:
            move(f, move_to_folder_id)
    return res


def move(file_id: str, to_folder_id: str) -> dict:
    cur = drive.files().get(fileId=file_id, fields="parents", **_q()).execute()
    f = drive.files().update(fileId=file_id, addParents=to_folder_id,
                             removeParents=",".join(cur.get("parents", [])), fields="id,name,parents", **_q()).execute()
    log("drive_move", f)
    return f


def delete(file_id: str, folder_id: str) -> dict:
    """Met la créa à la corbeille (récupérable 30 jours). Si le compte connecté n'en est pas propriétaire,
    Google l'interdit : on la retire alors du dossier commun."""
    ud = user_drive() or drive
    name = file_meta(file_id).get("name", "")
    try:
        ud.files().update(fileId=file_id, body={"trashed": True}, supportsAllDrives=True).execute()
        how = "corbeille"
    except Exception:
        ud.files().update(fileId=file_id, removeParents=folder_id, supportsAllDrives=True).execute()
        how = "retirée du dossier"
    log("drive_delete", {"name": name, "how": how})
    return {"ok": True, "name": name, "how": how}


def rename(file_id: str, new_name: str) -> dict:
    f = drive.files().update(fileId=file_id, body={"name": new_name}, fields="id,name", **_q()).execute()
    log("drive_rename", f)
    return f
