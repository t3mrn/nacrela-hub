"""Nacrela Studio: private web app (served on studio.<domain>)."""
import asyncio
import re
import hmac
import json
import secrets as pysecrets
import shutil
import tempfile
import time
import urllib.parse
from collections import defaultdict
from pathlib import Path

import httpx
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse, PlainTextResponse, RedirectResponse, Response, StreamingResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware

import core
import crea
import shopify
import invoices

WEB = Path(__file__).parent / "web"
COOKIE = "nh_sid"
SESSION_DAYS = 3650  # reste connecté (jusqu à « Se déconnecter »)
_fails: dict[str, list[float]] = defaultdict(list)
_thumb_cache: dict[str, tuple[float, bytes, str]] = {}
_global_fails: list[float] = []
CODES_FILE = core.SECRETS / "web_codes.json"  # {"teo": "scrypt$salt$hash"} : codes courts choisis par chacun


def _hash(code: str, salt: bytes | None = None) -> str:
    import hashlib
    import os
    salt = salt or os.urandom(16)
    h = hashlib.scrypt(code.encode(), salt=salt, n=2 ** 15, r=8, p=1, maxmem=64 * 1024 * 1024)
    return f"scrypt${salt.hex()}${h.hex()}"


def _codes() -> dict:
    try:
        return json.loads(CODES_FILE.read_text())
    except Exception:
        return {}


def _check_code(code: str) -> str | None:
    who = next((n for n, t in core.TOKENS.items() if code and hmac.compare_digest(t, code)), None)
    if who:
        return who
    for n, stored in _codes().items():
        try:
            _, salt, _h = stored.split("$")
            if hmac.compare_digest(_hash(code, bytes.fromhex(salt)), stored):
                return n
        except Exception:
            continue
    return None


# ---------------- sessions ----------------
def _session_who(req: Request) -> str | None:
    sid = req.cookies.get(COOKIE)
    if not sid:
        return None
    with core.db() as c:
        r = c.execute("select who, expires from sessions where sid=?", (sid,)).fetchone()
    if not r or r["expires"] < core.now():
        return None
    return r["who"]


# ---------------- cache partagé + temps réel ----------------
# Toutes les sessions partagent le même cache : 10 onglets ouverts = toujours 1 seul appel à Drive / Upload-Post.
_C: dict = {}                       # clé -> (expire, valeur)
_CL: dict = defaultdict(asyncio.Lock)


async def cached(key, ttl: float, fn):
    hit = _C.get(key)
    if hit and hit[0] > time.monotonic():
        return hit[1]
    async with _CL[key]:            # une seule requête en vol par clé (pas d'avalanche)
        hit = _C.get(key)
        if hit and hit[0] > time.monotonic():
            return hit[1]
        val = await fn()
        _C[key] = (time.monotonic() + ttl, val)
        if len(_C) > 500:
            now_ = time.monotonic()
            for k in [k for k, v in _C.items() if v[0] < now_]:
                _C.pop(k, None)
                lk = _CL.get(k)
                if lk is not None and not lk.locked():
                    _CL.pop(k, None)
        return val


class Live:
    v = 1
    sig: dict = {}
    cond: asyncio.Condition | None = None
    task: asyncio.Task | None = None
    seen = 0.0                      # dernier client en écoute
    waiters = 0

    @classmethod
    async def bump(cls):
        cls.v += 1
        async with cls.cond:
            cls.cond.notify_all()

    @classmethod
    def ensure(cls):
        if cls.cond is None:
            cls.cond = asyncio.Condition()
        if cls.task is None or cls.task.done():
            cls.task = asyncio.create_task(cls.watch())

    @classmethod
    async def check(cls, name, key, ttl, fn, sigf):
        try:
            _C.pop(key, None)
            val = await cached(key, ttl, fn)
            sig = sigf(val)
        except Exception:
            return False
        old = cls.sig.get(name)
        cls.sig[name] = sig
        return old is not None and old != sig

    @classmethod
    async def watch(cls):
        """Surveille Drive / planning / journal tant qu'au moins un onglet est ouvert, puis s'endort."""
        tick = 0
        while time.monotonic() - cls.seen < 90:
          try:
            changed = False
            # journal local (instantané, ne coûte rien) : toute action du site OU de Claude passe par là
            try:
                with core.db() as c:
                    j = c.execute("select max(ts), count(*) from journal").fetchone()
                j = (j[0], j[1])
            except Exception:
                j = None
            if cls.sig.get("journal") is not None and j != cls.sig["journal"]:
                _C.clear()          # une action a eu lieu : on jette le cache pour tout relire à jour
                changed = True
            cls.sig["journal"] = j
            if tick % 4 == 0:       # Drive toutes les ~8 s (fichiers ajoutés directement dans le Drive)
                for sh in core.shops():
                    if await cls.check(f"drive{sh['id']}", ("files", sh["id"], sh["folder_id"], ""), 6,
                                       lambda sh=sh: _files_payload(sh, sh["folder_id"], ""),
                                       lambda d: tuple((f["id"], f.get("name"), f.get("modifiedTime"), bool(f.get("thumbnailLink"))) for f in d["files"])):
                        changed = True
            if tick % 10 == 0:      # planning Upload-Post toutes les ~20 s (posts partis, statuts)
                if await cls.check("sched", ("scheduled",), 15, _scheduled_payload,
                                   lambda d: json.dumps(d, sort_keys=True, default=str)):
                    changed = True
            if tick % 6 == 0:       # commandes Shopify toutes les ~12 s, requête légère (sans images)
                for sh in core.shops():
                    if not shopify.conf(sh["id"]):
                        continue
                    if await cls.check(f"orders{sh['id']}", ("osig", sh["id"]), 10,
                                       lambda sid=sh["id"]: shopify.signature(sid), lambda d: d):
                        for k in [k for k in list(_C) if k and k[0] in ("orders", "inv")]:
                            _C.pop(k, None)
                        changed = True
            if changed:
                await cls.bump()
            tick += 1
            await asyncio.sleep(2)
          except Exception as e:     # une erreur ponctuelle ne doit jamais arrêter la surveillance
            print("live_error", str(e)[:200], flush=True)
            await asyncio.sleep(5)
        cls.sig.clear()


async def live(req: Request):
    """Long-poll : répond dès qu'il y a du nouveau (ou au bout de 25 s). Très léger, aucune requête externe."""
    Live.ensure()
    Live.seen = time.monotonic()
    try:
        v = int(req.query_params.get("v", 0))
    except ValueError:
        v = 0
    if v != Live.v or Live.waiters > 40:
        return JSONResponse({"v": Live.v}, headers={"Cache-Control": "no-store"})
    Live.waiters += 1
    try:
        async with Live.cond:
            await asyncio.wait_for(Live.cond.wait_for(lambda: Live.v != v), timeout=25)
    except asyncio.TimeoutError:
        pass
    finally:
        Live.waiters -= 1
        Live.seen = time.monotonic()
    return JSONResponse({"v": Live.v}, headers={"Cache-Control": "no-store"})


def guard(fn):
    async def wrapped(req: Request):
        who = _session_who(req)
        if not who:
            return JSONResponse({"error": "non connecté"}, status_code=401)
        if req.method != "GET" and req.headers.get("x-nh") != "1":
            return JSONResponse({"error": "requête refusée"}, status_code=403)
        core.WHO.set(who)
        if not core.CONFIGURED:
            return JSONResponse({"error": "serveur pas encore configuré"}, status_code=503)
        try:
            res = await fn(req)
            if req.method != "GET":   # une modif : cache vidé + tout le monde prévenu tout de suite
                _C.clear()
                if Live.cond is not None:
                    await Live.bump()
            return res
        except Exception as e:  # show the reason in the UI instead of a blank 500
            core.log("web_error", {"path": req.url.path, "error": str(e)})
            return JSONResponse({"error": str(e)[:500]}, status_code=500)
    return wrapped


async def index(req: Request):
    page = "index.html" if _session_who(req) else "login.html"
    return FileResponse(WEB / page, headers={"Cache-Control": "no-store"})


async def login(req: Request):
    ip = req.headers.get("x-forwarded-for", req.client.host if req.client else "?").split(",")[0].strip()
    _fails[ip] = [t for t in _fails[ip] if t > time.time() - 600]
    _global_fails[:] = [t for t in _global_fails if t > time.time() - 3600]
    if len(_fails[ip]) >= 5 or len(_global_fails) >= 30:
        return RedirectResponse("/?e=trop", status_code=303)
    form = await req.form()
    code = str(form.get("code", "")).strip()
    who = await run_in_threadpool(_check_code, code) if code else None
    if not who:
        _fails[ip].append(time.time())
        _global_fails.append(time.time())
        core.log("login_fail", {"ip": ip})
        return RedirectResponse("/?e=code", status_code=303)
    sid = pysecrets.token_urlsafe(32)
    import datetime as dt
    exp = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=SESSION_DAYS)).isoformat(timespec="seconds")
    with core.db() as c:
        c.execute("insert into sessions values(?,?,?)", (sid, who, exp))
    core.WHO.set(who)
    core.log("login", {"ip": ip})
    r = RedirectResponse("/", status_code=303)
    r.set_cookie(COOKIE, sid, max_age=SESSION_DAYS * 86400, httponly=True, secure=True, samesite="lax")
    return r


async def logout(req: Request):
    sid = req.cookies.get(COOKIE)
    if sid:
        with core.db() as c:
            c.execute("delete from sessions where sid=?", (sid,))
    r = RedirectResponse("/", status_code=303)
    r.delete_cookie(COOKIE)
    return r


NAMES_FILE = core.DATA / "names.json"
DEFAULT_NAMES = {"teo": "Téo", "pote": "Jules"}


def _names() -> dict:
    try:
        return {**DEFAULT_NAMES, **json.loads(NAMES_FILE.read_text())}
    except Exception:
        return dict(DEFAULT_NAMES)


def _google_email() -> str:
    try:
        return json.loads(core.OAUTH_TOKEN_FILE.read_text()).get("email", "")
    except Exception:
        return ""


# ---------------- API ----------------
def _sid(req) -> int:
    return int(req.path_params["sid"])


@guard
async def me(req: Request):
    return JSONResponse({
        "who": core.WHO.get(), "shops": core.shops(), "timezone": core.TZ_DEFAULT,
        "google_client": bool(core.oauth_client()), "google_connected": core.google_ok(), "names": _names(), "google_email": _google_email(),
        "sa_email": core.SA_EMAIL, "redirect_uri": f"https://{core.STUDIO_DOMAIN}/google/callback",
        "mcp_url": f"https://{core.DOMAIN}/mcp",
        "mcp_personal": f"https://{core.DOMAIN}/mcp?token={core.TOKENS.get(core.WHO.get(), '')}", "has_code": core.WHO.get() in _codes(),
        "shopify": {s["id"]: shopify.status(s["id"]) for s in core.shops()},
    })


async def _files_payload(shop, folder, q):
    items = await run_in_threadpool(core.list_folder, folder, q)
    path = []
    if folder != shop["folder_id"]:  # breadcrumb back to the shop root (max 6 levels)
        cur = folder
        for _ in range(6):
            m = await run_in_threadpool(lambda i=cur: core.drive.files().get(fileId=i, fields="id,name,parents",
                                                                            supportsAllDrives=True).execute())
            path.insert(0, {"id": m["id"], "name": m["name"]})
            if not m.get("parents") or m["parents"][0] == shop["folder_id"]:
                break
            cur = m["parents"][0]
    return {"folder": folder, "root": shop["folder_id"], "path": path, "files": items}


@guard
async def files(req: Request):
    shop = core.shop(_sid(req))
    folder = req.query_params.get("folder") or shop["folder_id"]
    q = req.query_params.get("q", "")[:100]
    return JSONResponse(await cached(("files", shop["id"], folder, q), 6, lambda: _files_payload(shop, folder, q)))


@guard
async def media(req: Request):
    fid = req.path_params["fid"]
    meta = await run_in_threadpool(core.file_meta, fid)
    headers = {"Authorization": "Bearer " + await run_in_threadpool(core.sa_token)}
    if req.headers.get("range"):
        headers["Range"] = req.headers["range"]
    client = httpx.AsyncClient(timeout=None)
    upstream = await client.send(client.build_request(
        "GET", f"https://www.googleapis.com/drive/v3/files/{fid}?alt=media&supportsAllDrives=true", headers=headers), stream=True)
    out = {k: v for k, v in upstream.headers.items() if k.lower() in ("content-length", "content-range", "accept-ranges")}
    out["Content-Type"] = meta.get("mimeType") or "application/octet-stream"
    out.setdefault("Accept-Ranges", "bytes")
    out["Cache-Control"] = "private, max-age=3600"

    async def body():
        try:
            async for chunk in upstream.aiter_bytes(256 * 1024):
                yield chunk
        finally:
            await upstream.aclose()
            await client.aclose()
    return StreamingResponse(body(), status_code=upstream.status_code, headers=out)


_THUMB_DIR = core.DATA / "thumbs"
_THUMB_DIR.mkdir(exist_ok=True)
_thumb_sem = asyncio.Semaphore(6)
_thumb_http = httpx.AsyncClient(timeout=15, follow_redirects=True)
_THUMB_HDR = {"Cache-Control": "private, max-age=604800"}


@guard
async def thumb(req: Request):
    fid = req.path_params["fid"]
    if not re.fullmatch(r"[\w-]{10,80}", fid):
        return Response(status_code=404)
    f = _THUMB_DIR / (fid + ".jpg")
    if f.exists() and f.stat().st_size > 0:
        return Response(f.read_bytes(), media_type="image/jpeg", headers=_THUMB_HDR)
    async with _thumb_sem:
        if f.exists() and f.stat().st_size > 0:
            return Response(f.read_bytes(), media_type="image/jpeg", headers=_THUMB_HDR)
        try:
            tok = await run_in_threadpool(core.sa_token)
            h = {"Authorization": "Bearer " + tok}
            m = await _thumb_http.get(f"https://www.googleapis.com/drive/v3/files/{fid}",
                                      params={"fields": "thumbnailLink", "supportsAllDrives": "true"}, headers=h)
            link = m.json().get("thumbnailLink") if m.status_code == 200 else None
            if not link:
                return Response(status_code=404, headers={"Cache-Control": "no-store"})
            r = await _thumb_http.get(link.split("=s")[0] + "=s480", headers=h)
        except Exception:
            return Response(status_code=404, headers={"Cache-Control": "no-store"})
        if r.status_code != 200 or not r.content:
            return Response(status_code=404, headers={"Cache-Control": "no-store"})
        tmp = f.with_suffix(".tmp")
        tmp.write_bytes(r.content)
        tmp.replace(f)
        return Response(r.content, media_type=r.headers.get("content-type", "image/jpeg"), headers=_THUMB_HDR)


@guard
async def upload(req: Request):
    shop = core.shop(_sid(req))
    form = await req.form(max_files=50, max_fields=20, max_part_size=1024 * 1024)
    folder = str(form.get("folder") or shop["folder_id"])
    done = []
    for up in form.getlist("files"):
        tmpd = Path(tempfile.mkdtemp(dir=core.DATA))
        p = tmpd / "upload.bin"
        with p.open("wb") as fh:
            await run_in_threadpool(shutil.copyfileobj, up.file, fh, 8 * 1024 * 1024)
        try:
            res = await run_in_threadpool(core.upload_to_drive, p, up.filename or "creative", folder, up.content_type)
            done.append(res)
        finally:
            shutil.rmtree(tmpd, ignore_errors=True)
    core.log("upload", {"shop": shop["name"], "files": [d["name"] for d in done]})
    return JSONResponse({"uploaded": done})


@guard
async def rename_file(req: Request):
    body = await req.json()
    return JSONResponse(await run_in_threadpool(core.rename, req.path_params["fid"], body["name"]))


@guard
async def delete_file(req: Request):
    b = await req.json()
    shop = core.shop(int(b["shop_id"]))
    folder = b.get("folder") or shop["folder_id"]
    return JSONResponse(await run_in_threadpool(core.delete, req.path_params["fid"], folder))


@guard
async def publish(req: Request):
    b = await req.json()
    shop = core.shop(int(b["shop_id"]))
    res = await run_in_threadpool(
        core.do_publish, shop, b["file_ids"], b["platforms"], b.get("caption", ""), b.get("scheduled_at", ""),
        b.get("timezone", ""), b.get("titles") or {}, b.get("youtube_description", ""), b.get("tiktok_privacy", ""),
        b.get("first_comment", ""), b.get("move_to_folder_id", ""))
    return JSONResponse(res)


def _local_posts(limit=200):
    with core.db() as c:
        return [dict(r) for r in c.execute("select * from posts order by id desc limit ?", (limit,))]


async def _scheduled_payload():
    res = await run_in_threadpool(core.up.list_scheduled)
    return {"upload_post": res, "local": _local_posts()}


@guard
async def scheduled(req: Request):
    return JSONResponse(await cached(("scheduled",), 15, _scheduled_payload))


@guard
async def cancel_scheduled(req: Request):
    jid = req.path_params["jid"]
    r = await run_in_threadpool(core.up.cancel_scheduled, jid)
    core.log("scheduled_cancel", {"job_id": jid})
    return JSONResponse(r)


@guard
async def history(req: Request):
    page = max(1, min(50, int(req.query_params.get("page", 1))))

    async def get():
        return {"upload_post": await run_in_threadpool(core.up.get_history, page, 50), "local": _local_posts()}
    return JSONResponse(await cached(("history", page), 30, get))


@guard
async def post_stats(req: Request):
    rid = req.path_params["rid"]
    return JSONResponse(await run_in_threadpool(core.up.get_post_analytics, rid, None))


@guard
async def accounts(req: Request):
    shop = core.shop(_sid(req))
    res = await cached(("users",), 60, lambda: run_in_threadpool(core.up.list_users))
    prof = next((p for p in res.get("profiles", []) if p.get("username") == shop["up_user"]), None)
    return JSONResponse({"shop": shop, "profile": prof, "plan": res.get("plan"), "limit": res.get("limit")})


@guard
async def stats(req: Request):
    shop = core.shop(_sid(req))
    plats = [p for p in req.query_params.get("platforms", "").split(",") if p]
    out = {}
    for p in plats:
        try:
            out[p] = await run_in_threadpool(core.up.get_analytics, shop["up_user"], [p], None)
        except Exception as e:
            out[p] = {"error": str(e)[:300]}
    return JSONResponse(out)


@guard
async def connect_url(req: Request):
    shop = core.shop(_sid(req))
    r = await run_in_threadpool(lambda: core.up.generate_jwt(
        shop["up_user"], redirect_url=f"https://{core.STUDIO_DOMAIN}/#comptes", language="fr",
        redirect_button_text="Retour au studio", connect_title=shop["name"],
        platforms=["instagram", "facebook", "tiktok", "youtube", "x", "threads", "pinterest"]))
    url = r.get("access_url") or r.get("url") or r.get("connect_url")
    return JSONResponse({"url": url, "raw": None if url else r})


@guard
async def create_shop(req: Request):
    b = await req.json()
    name = (b.get("name") or "").strip()
    if not name:
        return JSONResponse({"error": "nom obligatoire"}, status_code=400)
    username = core.slug(name)
    await run_in_threadpool(core.up.create_user, username)
    folder = await run_in_threadpool(core.create_app_folder, f"{name} – Créas")
    with core.db() as c:
        c.execute("insert into shops(name, up_user, folder_id, created) values(?,?,?,?)", (name, username, folder, core.now()))
    core.log("create_shop", {"name": name, "up_user": username})
    return JSONResponse({"ok": True, "shops": core.shops()})


@guard
async def shop_new_folder(req: Request):
    shop = core.shop(_sid(req))
    folder = await run_in_threadpool(core.create_app_folder, f"{shop['name']} – Créas")
    core.update_shop(shop["id"], folder_id=folder)
    core.log("shop_folder", {"shop": shop["name"], "folder": folder})
    return JSONResponse({"ok": True, "folder_id": folder})


@guard
async def shopify_connect(req: Request):
    b = await req.json()
    sid = _sid(req)
    if b.get("disconnect"):
        shopify.disconnect(sid)
        core.log("shopify_disconnected", {"shop": sid})
        return JSONResponse({"ok": True})
    if not all((b.get(k) or "").strip() for k in ("domain", "client_id", "client_secret")):
        return JSONResponse({"error": "Remplis l'adresse, l'ID client et le secret"}, status_code=400)
    try:
        r = await shopify.connect(sid, b["domain"], b["client_id"], b["client_secret"])
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)
    core.log("shopify_connected", {"shop": sid, "store": r["domain"]})
    return JSONResponse({"ok": True, **r})


@guard
async def shopify_orders(req: Request):
    sid = _sid(req)
    q, after = req.query_params.get("q", "")[:200], (req.query_params.get("after") or "")[:400] or None
    try:
        return JSONResponse(await cached(("orders", sid, q, after), 30, lambda: shopify.orders(sid, q, after)))
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)


@guard
async def shopify_products(req: Request):
    sid = _sid(req)
    try:
        return JSONResponse({"products": await cached(("products", sid), 300, lambda: shopify.products(sid))})
    except Exception as e:  # pas de droit read_products ou boutique non connectée
        return JSONResponse({"products": [], "error": str(e)[:200]})


@guard
async def invoices_list(req: Request):
    return JSONResponse(await run_in_threadpool(invoices.list_, _sid(req)))


@guard
async def invoice_orders(req: Request):
    inv = invoices.get(int(req.path_params["iid"]))
    nums = list(range(inv["order_from"], inv["order_to"] + 1))
    try:
        orders = await cached(("inv", inv["id"]), 120, lambda: shopify.orders_by_numbers(inv["shop_id"], nums))
    except ValueError as e:
        return JSONResponse({"invoice": inv, "orders": [], "error": str(e)})
    return JSONResponse({"invoice": inv, "orders": orders, "expected": len(nums)})


@guard
async def invoice_paid(req: Request):
    b = await req.json()
    return JSONResponse(await run_in_threadpool(invoices.set_paid, int(req.path_params["iid"]), bool(b.get("paid"))))


@guard
async def invoice_add(req: Request):
    b = await req.json()
    try:
        inv = invoices.add(_sid(req), str(b["ref"]).strip(), int(b["order_from"]), int(b["order_to"]), float(str(b["total"]).replace(",", ".")),
                           b.get("date") or None, b.get("note") or "")
    except (KeyError, ValueError) as e:
        return JSONResponse({"error": "Champs manquants ou invalides"}, status_code=400)
    return JSONResponse(inv)


@guard
async def set_my_code(req: Request):
    b = await req.json()
    code = str(b.get("code", "")).strip()
    if len(code) < 6:
        return JSONResponse({"error": "6 caractères minimum"}, status_code=400)
    who = core.WHO.get()
    codes = _codes()
    codes[who] = await run_in_threadpool(_hash, code)
    CODES_FILE.write_text(json.dumps(codes))
    CODES_FILE.chmod(0o600)
    core.log("code_changed", {})
    return JSONResponse({"ok": True})


@guard
async def set_my_name(req: Request):
    name = str((await req.json()).get("name", "")).strip()[:30]
    if not name:
        return JSONResponse({"error": "prénom vide"}, status_code=400)
    try:
        cur = json.loads(NAMES_FILE.read_text())
    except Exception:
        cur = {}
    cur[core.WHO.get()] = name
    NAMES_FILE.write_text(json.dumps(cur, ensure_ascii=False))
    return JSONResponse({"ok": True, "names": _names()})


@guard
async def journal(req: Request):
    async def get():
        with core.db() as c:
            return [dict(r) for r in c.execute("select ts,who,action,detail from journal order by ts desc limit 100").fetchall()]
    return JSONResponse(await cached(("journal",), 3, get))


@guard
async def google_client(req: Request):
    b = await req.json()
    cid, cs = (b.get("client_id") or "").strip(), (b.get("client_secret") or "").strip()
    if not cid.endswith(".apps.googleusercontent.com") or not cs:
        return JSONResponse({"error": "ID client ou secret invalide"}, status_code=400)
    core.OAUTH_CLIENT_FILE.write_text(json.dumps({"client_id": cid, "client_secret": cs}))
    core.OAUTH_CLIENT_FILE.chmod(0o600)
    core.log("google_client_set", {})
    return JSONResponse({"ok": True})


KIE_FILE = core.DATA / "kie_key"


def kie_key() -> str:
    try:
        return KIE_FILE.read_text().strip()
    except OSError:
        return ""


async def _kie_credits(key: str):
    async with httpx.AsyncClient(timeout=15) as h:
        r = await h.get("https://api.kie.ai/api/v1/chat/credit", headers={"Authorization": "Bearer " + key})
    try:
        j = r.json()
    except ValueError:
        return None
    return j.get("data") if r.status_code == 200 and j.get("code") == 200 else None


@guard
async def kie(req: Request):
    """Clé API Kie du studio : jamais renvoyée au navigateur, seulement « configurée » et le solde."""
    if req.method == "GET":
        k = kie_key()
        return JSONResponse({"configured": bool(k), "credits": await _kie_credits(k) if k else None})
    b = await req.json()
    if b.get("disconnect"):
        KIE_FILE.unlink(missing_ok=True)
        core.log("kie_removed", {})
        return JSONResponse({"ok": True})
    key = str(b.get("key", "")).strip()
    if len(key) < 16 or any(c.isspace() for c in key):
        return JSONResponse({"error": "Clé invalide"}, status_code=400)
    cr = await _kie_credits(key)
    if cr is None:
        return JSONResponse({"error": "Kie refuse cette clé"}, status_code=400)
    KIE_FILE.write_text(key)
    KIE_FILE.chmod(0o600)
    core.log("kie_set", {})
    return JSONResponse({"ok": True, "credits": cr})


async def google_connect(req: Request):
    if not _session_who(req):
        return RedirectResponse("/")
    cl = core.oauth_client()
    if not cl:
        return PlainTextResponse("Ajoute d'abord l'ID client Google dans Réglages.", status_code=400)
    state = pysecrets.token_urlsafe(16)
    q = urllib.parse.urlencode({
        "client_id": cl["client_id"], "redirect_uri": f"https://{core.STUDIO_DOMAIN}/google/callback",
        "response_type": "code", "scope": " ".join(core.DRIVE_SCOPE_USER + ["openid", "email"]), "access_type": "offline",
        "prompt": "consent", "state": state, "include_granted_scopes": "true"})
    r = RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + q)
    r.set_cookie("nh_state", state, max_age=600, httponly=True, secure=True, samesite="lax")
    return r


async def google_callback(req: Request):
    who = _session_who(req)
    if not who:
        return RedirectResponse("/")
    if not req.query_params.get("state") or req.query_params.get("state") != req.cookies.get("nh_state"):
        return PlainTextResponse("État invalide, recommence depuis Réglages.", status_code=400)
    if req.query_params.get("error"):
        return RedirectResponse("/#reglages")
    cl = core.oauth_client()
    async with httpx.AsyncClient(timeout=20) as h:
        r = await h.post("https://oauth2.googleapis.com/token", data={
            "code": req.query_params["code"], "client_id": cl["client_id"], "client_secret": cl["client_secret"],
            "redirect_uri": f"https://{core.STUDIO_DOMAIN}/google/callback", "grant_type": "authorization_code"})
    tok = r.json()
    if "refresh_token" not in tok:
        return PlainTextResponse("Google n'a pas renvoyé d'accès durable. Réessaie depuis Réglages.", status_code=400)
    email = ""
    try:
        async with httpx.AsyncClient(timeout=10) as h:
            email = (await h.get("https://www.googleapis.com/oauth2/v3/userinfo", headers={"Authorization": "Bearer " + tok["access_token"]})).json().get("email", "")
    except Exception:
        pass
    core.OAUTH_TOKEN_FILE.write_text(json.dumps({"refresh_token": tok["refresh_token"], "scope": tok.get("scope", ""), "email": email}))
    core.OAUTH_TOKEN_FILE.chmod(0o600)
    core.WHO.set(who)
    core.log("google_connected", {})
    return RedirectResponse("/#reglages")


PRIVACY = """<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confidentialité – Nacrela Studio</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 20px;color:#222}h1{font-size:26px}</style>
<h1>Règles de confidentialité – Nacrela Studio</h1>
<p>Nacrela Studio (studio.nacrelastudio.com) est un outil interne et privé de l'équipe Nacrela Studio. Il n'est pas ouvert au public.</p>
<p><b>Données Google utilisées.</b> Avec l'autorisation « drive.file », l'outil peut uniquement créer des fichiers dans Google Drive (les vidéos et photos que l'équipe importe) et accéder aux fichiers qu'il a lui-même créés. Il n'a pas accès au reste du Drive.</p>
<p><b>Utilisation.</b> Ces fichiers servent seulement à préparer et programmer les publications de la marque sur ses propres comptes de réseaux sociaux. Aucune donnée n'est vendue, partagée avec des tiers à des fins publicitaires, ni utilisée pour entraîner des modèles.</p>
<p><b>Conservation et suppression.</b> Les fichiers restent dans le Drive de l'équipe. L'accès peut être retiré à tout moment depuis https://myaccount.google.com/permissions.</p>
<p><b>Contact.</b> kontakt@nacrelastudio.com</p></html>"""


async def privacy(req: Request):
    return Response(PRIVACY, media_type="text/html")


async def health(req: Request):
    return PlainTextResponse("ok")


# ---------------- Créatives IA ----------------
_cr_resumed = False
_VID_EXT = (".mp4", ".mov", ".webm", ".m4v")


def _cr(req) -> dict:
    r = crea.get(int(req.path_params["cid"]))
    if not r:
        raise ValueError("Demande introuvable")
    return r


@guard
async def creas_list(req: Request):
    global _cr_resumed
    if not _cr_resumed:
        _cr_resumed = True
        crea.resume_all()
    shop = core.shop(_sid(req))
    return JSONResponse({"creas": crea.listing(shop["id"]), "kie": bool(crea.kie_key()), "claude": bool(crea.claude_key())})


@guard
async def creas_new(req: Request):
    shop = core.shop(_sid(req))
    form = await req.form(max_files=4, max_fields=14, max_part_size=64 * 1024)
    kind = "multi" if form.get("kind") == "multi" else "idee"
    up = form.get("file")
    has_file = bool(up is not None and getattr(up, "filename", ""))
    idea = str(form.get("idea") or "").strip()[:4000]
    if kind == "multi" and not has_file:
        return JSONResponse({"error": "Ajoute la vidéo de départ"}, status_code=400)
    if kind == "idee" and len(idea) < 10:
        return JSONResponse({"error": "Décris ton idée en quelques mots"}, status_code=400)
    ok_ext = _VID_EXT + ((".jpg", ".jpeg", ".png", ".webp") if kind == "idee" else ())
    if has_file and not up.filename.lower().endswith(ok_ext):
        return JSONResponse({"error": "Format de fichier refusé"}, status_code=400)
    worlds = [w for w in json.loads(form.get("worlds") or "[]") if w in crea.WORLDS][:12]
    if not worlds:
        return JSONResponse({"error": "Choisis au moins un style"}, status_code=400)
    try:
        product = json.loads(form.get("product") or "{}")
    except ValueError:
        product = {}
    product = {k: str(product.get(k, "") or "")[:1000] for k in ("id", "title", "image", "full", "desc")}
    for k in ("image", "full"):
        if product[k] and not product[k].startswith("https://"):
            product[k] = ""
    if product["full"]:
        product["image"] = product["full"]  # la vraie photo (pas la miniature) pour Kie
    dest, name = None, ""
    if has_file:
        dest, name = crea.DIR / f"src_{pysecrets.token_hex(8)}{Path(up.filename).suffix.lower()}", up.filename
        size = 0
        with dest.open("wb") as fh:
            while chunk := await up.read(8 * 1024 * 1024):
                size += len(chunk)
                if size > 600 * 1024 * 1024:
                    fh.close(); dest.unlink(missing_ok=True)
                    return JSONResponse({"error": "Fichier trop lourd (600 Mo max)"}, status_code=400)
                fh.write(chunk)
    pimgs = []
    for u in form.getlist("pimgs")[:3]:
        ext = Path(getattr(u, "filename", "") or "").suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        data = await u.read(15 * 1024 * 1024 + 1)
        if len(data) > 15 * 1024 * 1024:
            continue
        f = crea.DIR / f"pimg_{pysecrets.token_hex(8)}{ext}"
        f.write_bytes(data)
        pimgs.append(str(f))
    if dest and dest.suffix in _VID_EXT:
        await run_in_threadpool(crea.make_sheet, dest)
    note = idea if kind == "idee" else str(form.get("note") or "")
    pid = int(form.get("perso_id") or 0) or None
    if "ugc" in worlds and (not pid or not crea.perso(pid) or not dest or dest.suffix not in _VID_EXT):
        if dest:
            dest.unlink(missing_ok=True)
        return JSONResponse({"error": "Pour l'UGC : choisis un perso et ajoute une vidéo de référence"}, status_code=400)
    ids = crea.create_requests(shop["id"], kind, worlds, product, str(form.get("market") or "")[:40], str(form.get("lang") or "")[:10],
                               note, dest, name, pid, pimgs, form.get("keep_audio") == "1")
    core.log("crea_request", {"ids": ids, "worlds": worlds, "kind": kind})
    crea.write_later(ids)
    return JSONResponse({"ids": ids})


@guard
async def crea_file(req: Request):
    r = _cr(req)
    what = req.path_params["what"]
    p = {"src": r["src"], "video": r["video"], "sheet": str(Path(r["src"]).with_suffix(".jpg")) if r["src"] else None}.get(what)
    if not p or not Path(p).is_file() or Path(p).resolve().parent != crea.DIR.resolve():
        return Response(status_code=404)
    hdr = {"Cache-Control": "private, max-age=86400"}
    if what == "video" and req.query_params.get("dl"):
        return FileResponse(p, filename=f"crea_{r['id']}_{r['world']}.mp4", headers=hdr)
    return FileResponse(p, headers=hdr)


@guard
async def crea_script(req: Request):
    b = await req.json()
    try:
        return JSONResponse(crea.set_script(int(req.path_params["cid"]), str(b.get("script", "")), b.get("dur")))
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)


@guard
async def crea_generate(req: Request):
    b = await req.json()
    if b.get("confirm") is not True:
        return JSONResponse({"error": "Confirmation manquante"}, status_code=400)
    try:
        return JSONResponse(await crea.start(int(req.path_params["cid"])))
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)


@guard
async def crea_delete(req: Request):
    try:
        crea.delete(int(req.path_params["cid"]))
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)
    core.log("crea_delete", {"id": req.path_params["cid"]})
    return JSONResponse({"ok": True})


@guard
async def crea_to_drive(req: Request):
    r = _cr(req)
    if r["status"] != "prete" or not r["video"]:
        return JSONResponse({"error": "La vidéo n'est pas prête"}, status_code=400)
    shop = core.shop(r["shop_id"])
    name = f"IA {crea.WORLDS.get(r['world'], r['world'])} - {Path(r['src_name'] or 'pub').stem[:60]} - {r['id']}.mp4"
    res = await run_in_threadpool(core.upload_to_drive, Path(r["video"]), name, shop["folder_id"], "video/mp4")
    core.log("upload", {"shop": shop["name"], "files": [name]})
    return JSONResponse(res)


@guard
async def claude_api(req: Request):
    """Clé API Anthropic : Claude écrit les scripts des créas tout seul. Jamais renvoyée au navigateur."""
    if req.method == "GET":
        return JSONResponse({"configured": bool(crea.claude_key()), "model": crea.CLAUDE_MODEL})
    b = await req.json()
    if b.get("disconnect"):
        crea.CLAUDE_FILE.unlink(missing_ok=True)
        core.log("claude_removed", {})
        return JSONResponse({"ok": True})
    key = str(b.get("key", "")).strip()
    if len(key) < 20 or any(ch.isspace() for ch in key):
        return JSONResponse({"error": "Clé invalide"}, status_code=400)
    if not await crea.claude_check(key):
        return JSONResponse({"error": "Anthropic refuse cette clé"}, status_code=400)
    crea.CLAUDE_FILE.write_text(key)
    crea.CLAUDE_FILE.chmod(0o600)
    core.log("claude_set", {})
    for r in crea.listing(status="attente_script", limit=20):  # les demandes déjà en attente
        asyncio.get_running_loop().create_task(crea.write_script(r["id"]))
    return JSONResponse({"ok": True})


@guard
async def crea_idea(req: Request):
    """Modifier l'idée de départ d'une créa, puis Claude réécrit le script."""
    b = await req.json()
    cid = int(req.path_params["cid"])
    r = crea.get(cid)
    note = str(b.get("note", "")).strip()[:4000]
    if not r or r["status"] in ("en_cours", "prete"):
        return JSONResponse({"error": "Impossible de modifier cette créa"}, status_code=400)
    if len(note) < 10:
        return JSONResponse({"error": "Décris ton idée en quelques mots"}, status_code=400)
    crea._set(cid, note=note)
    if crea.claude_key():
        asyncio.get_running_loop().create_task(crea.write_script(cid))
    return JSONResponse({"ok": True})


@guard
async def crea_rewrite(req: Request):
    if not crea.claude_key():
        return JSONResponse({"error": "Ajoute la clé Claude (Anthropic) dans Réglages"}, status_code=400)
    b = await req.json()
    cid = int(req.path_params["cid"])
    r = crea.get(cid)
    if not r or r["status"] in ("en_cours", "prete"):
        return JSONResponse({"error": "Impossible de réécrire cette créa"}, status_code=400)
    asyncio.get_running_loop().create_task(crea.write_script(cid, str(b.get("extra", ""))))
    return JSONResponse({"ok": True})


@guard
async def persos_api(req: Request):
    if req.method == "GET":
        return JSONResponse({"persos": crea.persos()})
    if req.headers.get("content-type", "").startswith("application/json"):
        b = await req.json()
        if b.get("remove"):
            crea.del_perso(int(b["remove"]))
            core.log("perso_removed", {"id": b["remove"]})
        return JSONResponse({"persos": crea.persos()})
    form = await req.form(max_files=3, max_fields=4, max_part_size=4 * 1024)
    ups = [u for u in form.getlist("files") if getattr(u, "filename", "")]
    if not ups:
        return JSONResponse({"error": "Ajoute 1 à 3 photos du perso"}, status_code=400)
    tmpd = Path(tempfile.mkdtemp(dir=core.DATA))
    files = []
    try:
        for i, u in enumerate(ups[:3]):
            ext = Path(u.filename).suffix.lower()
            if ext not in (".jpg", ".jpeg", ".png", ".webp"):
                return JSONResponse({"error": "Photos JPG, PNG ou WebP"}, status_code=400)
            data = await u.read(15 * 1024 * 1024 + 1)
            if len(data) > 15 * 1024 * 1024:
                return JSONResponse({"error": "Photo trop lourde (15 Mo max)"}, status_code=400)
            f = tmpd / f"{i}{ext}"; f.write_bytes(data); files.append(f)
        res = crea.add_perso(str(form.get("name") or "Perso").strip(), files)
    finally:
        shutil.rmtree(tmpd, ignore_errors=True)
    core.log("perso_added", res)
    return JSONResponse({"ok": True, **res, "persos": crea.persos()})


@guard
async def perso_img(req: Request):
    p = crea.perso(int(req.path_params["pid"]))
    n = int(req.path_params["n"])
    if not p or n >= len(p["images"]) or Path(p["images"][n]).resolve().parent != crea.PERSOS.resolve():
        return Response(status_code=404)
    return FileResponse(p["images"][n], headers={"Cache-Control": "private, max-age=86400"})


@guard
async def skills_api(req: Request):
    """Skills des créas : la liste (GET), l'envoi d'un zip pour un style, ou la suppression."""
    if req.method == "GET":
        return JSONResponse({"skills": crea.skills(), "worlds": crea.WORLDS})
    ctype = req.headers.get("content-type", "")
    if ctype.startswith("application/json"):
        b = await req.json()
        if b.get("remove"):
            crea.remove_skill(str(b["remove"]))
            core.log("skill_removed", {"world": b["remove"]})
        return JSONResponse({"skills": crea.skills()})
    form = await req.form(max_files=1, max_fields=4, max_part_size=4 * 1024)
    up, world = form.get("file"), str(form.get("world") or "")
    if not up or not getattr(up, "filename", "").lower().endswith(".zip"):
        return JSONResponse({"error": "Envoie le skill en .zip"}, status_code=400)
    tmp = Path(tempfile.mkdtemp(dir=core.DATA)) / "skill.zip"
    data = await up.read(20 * 1024 * 1024 + 1)
    if len(data) > 20 * 1024 * 1024:
        return JSONResponse({"error": "Zip trop lourd (20 Mo max)"}, status_code=400)
    tmp.write_bytes(data)
    try:
        res = await run_in_threadpool(crea.install_skill, world, tmp)
    except (ValueError, OSError) as e:
        return JSONResponse({"error": str(e)}, status_code=400)
    except Exception:  # zip abîmé
        return JSONResponse({"error": "Zip illisible"}, status_code=400)
    finally:
        shutil.rmtree(tmp.parent, ignore_errors=True)
    core.log("skill_installed", res)
    return JSONResponse({"ok": True, **res, "skills": crea.skills()})


class CachedStatic(StaticFiles):
    """Fichiers versionnés (?v=…) gardés un an par le navigateur, les autres 5 minutes."""
    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        if r.status_code == 200:
            r.headers["Cache-Control"] = "public, max-age=31536000, immutable" if b"v=" in scope.get("query_string", b"") else "public, max-age=300"
        return r


_SEC_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"same-origin"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=(), payment=()"),
    (b"strict-transport-security", b"max-age=31536000"),
    (b"content-security-policy", b"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
     b"font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self'; "
     b"frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"),
]


class SecurityHeaders:
    """En-têtes de sécurité sur toutes les réponses (anti-iframe, anti-sniffing, CSP)."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def send2(msg):
            if msg["type"] == "http.response.start":
                have = {k.lower() for k, _ in msg.get("headers", [])}
                msg["headers"] = list(msg.get("headers", [])) + [(k, v) for k, v in _SEC_HEADERS if k not in have]
            await send(msg)
        return await self.app(scope, receive, send2)


routes = [
    Route("/", index),
    Route("/health", health),
    Route("/privacy", privacy),
    Route("/login", login, methods=["POST"]),
    Route("/logout", logout),
    Route("/google/connect", google_connect),
    Route("/google/callback", google_callback),
    Route("/api/me", me),
    Route("/api/shops", create_shop, methods=["POST"]),
    Route("/api/shops/{sid:int}/files", files),
    Route("/api/shops/{sid:int}/upload", upload, methods=["POST"]),
    Route("/api/shops/{sid:int}/accounts", accounts),
    Route("/api/shops/{sid:int}/stats", stats),
    Route("/api/shops/{sid:int}/connect", connect_url, methods=["POST"]),
    Route("/api/shops/{sid:int}/new-folder", shop_new_folder, methods=["POST"]),
    Route("/api/shops/{sid:int}/shopify", shopify_connect, methods=["POST"]),
    Route("/api/shops/{sid:int}/orders", shopify_orders),
    Route("/api/shops/{sid:int}/products", shopify_products),
    Route("/api/shops/{sid:int}/invoices", invoices_list),
    Route("/api/shops/{sid:int}/invoices/new", invoice_add, methods=["POST"]),
    Route("/api/invoices/{iid:int}/orders", invoice_orders),
    Route("/api/invoices/{iid:int}/paid", invoice_paid, methods=["POST"]),
    Route("/api/media/{fid}", media),
    Route("/api/thumb/{fid}", thumb),
    Route("/api/files/{fid}/rename", rename_file, methods=["POST"]),
    Route("/api/files/{fid}/delete", delete_file, methods=["POST"]),
    Route("/api/publish", publish, methods=["POST"]),
    Route("/api/scheduled", scheduled),
    Route("/api/scheduled/{jid}", cancel_scheduled, methods=["DELETE"]),
    Route("/api/history", history),
    Route("/api/post-stats/{rid}", post_stats),
    Route("/api/journal", journal),
    Route("/api/live", guard(live)),
    Route("/api/my-code", set_my_code, methods=["POST"]),
    Route("/api/my-name", set_my_name, methods=["POST"]),
    Route("/api/google/client", google_client, methods=["POST"]),
    Route("/api/kie", kie, methods=["GET", "POST"]),
    Route("/api/skills", skills_api, methods=["GET", "POST"]),
    Route("/api/persos", persos_api, methods=["GET", "POST"]),
    Route("/api/claude", claude_api, methods=["GET", "POST"]),
    Route("/api/creas/{cid:int}/rewrite", crea_rewrite, methods=["POST"]),
    Route("/api/creas/{cid:int}/idea", crea_idea, methods=["POST"]),
    Route("/api/persos/{pid:int}/img/{n:int}", perso_img),
    Route("/api/shops/{sid:int}/creas", creas_list),
    Route("/api/shops/{sid:int}/creas/new", creas_new, methods=["POST"]),
    Route("/api/creas/{cid:int}/{what:str}", crea_file),
    Route("/api/creas/{cid:int}/script", crea_script, methods=["POST"]),
    Route("/api/creas/{cid:int}/generate", crea_generate, methods=["POST"]),
    Route("/api/creas/{cid:int}/delete", crea_delete, methods=["POST"]),
    Route("/api/creas/{cid:int}/to-drive", crea_to_drive, methods=["POST"]),
    Mount("/static", GZipMiddleware(CachedStatic(directory=WEB / "static"), minimum_size=800), name="static"),
]
app = SecurityHeaders(Starlette(routes=routes))
