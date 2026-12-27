"""Créatives IA : demandes (pub de départ + univers), scripts écrits par Claude via le connecteur,
génération Seedance 2.5 sur Kie après validation dans le Studio, vidéos rangées sur le serveur.

Cycle d'une demande : attente_script -> script_pret -> en_cours -> prete | echec
Rien n'est généré sans un clic « Valider et générer » (ou un oui explicite à Claude)."""
import asyncio
import json
import subprocess
from pathlib import Path

import httpx

import core

DIR = core.DATA / "creas"
DIR.mkdir(parents=True, exist_ok=True)
KIE_FILE = core.DATA / "kie_key"
MODEL = "bytedance/seedance-2-5"
RATE = {"480p": 28, "720p": 63}  # crédits Kie par seconde (relevé déc. 2026)
WORLDS = {"cartoon": "Cartoon 3D", "ugc": "UGC", "iteration": "Itération", "clay": "Clay motion", "briques": "Jouet en briques",
          "blocs": "Jeu vidéo en blocs", "micro": "Micro-trottoir", "podcast": "Podcast", "scene": "Talk sur scène",
          "clip": "Clip musical", "squelettes": "Squelettes 3D", "tableau": "Tableau blanc", "grille": "Monde bleu quadrillé"}
_RUNNING: set[int] = set()

with core.db() as c:
    c.execute("create table if not exists creas(id integer primary key, ts text, who text, shop_id int, kind text, world text, "
              "product text, market text, lang text, note text, src text, src_name text, script text, status text, "
              "res text, dur int, cost int, task_id text, video text, error text, updated text)")


def kie_key() -> str:
    try:
        return KIE_FILE.read_text().strip()
    except OSError:
        return ""


def cost(res: str, dur: int) -> int:
    return RATE.get(res, 28) * int(dur)


def _row(r) -> dict:
    d = dict(r)
    d["product"] = json.loads(d["product"] or "{}")
    d["has_src"] = bool(d.pop("src", None))
    d["has_video"] = bool(d.pop("video", None))
    d["world_name"] = WORLDS.get(d["world"], d["world"])
    return d


def get(cid: int) -> dict | None:
    with core.db() as c:
        r = c.execute("select * from creas where id=?", (cid,)).fetchone()
    return dict(r) if r else None


def listing(shop_id: int | None = None, status: str | None = None, limit: int = 60) -> list[dict]:
    q, a = "select * from creas where 1=1", []
    if shop_id is not None:
        q += " and shop_id=?"; a.append(shop_id)
    if status:
        q += " and status=?"; a.append(status)
    with core.db() as c:
        rows = c.execute(q + " order by id desc limit ?", (*a, limit)).fetchall()
    return [_row(r) for r in rows]


def _set(cid: int, **kw) -> None:
    kw["updated"] = core.now()
    with core.db() as c:
        c.execute(f"update creas set {', '.join(k + '=?' for k in kw)} where id=?", (*kw.values(), cid))


def ffmpeg() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def make_sheet(src: Path) -> None:
    """Planche de contrôle de la pub de départ (1 image/s, 30 premières secondes) pour que Claude la voie."""
    out = src.with_suffix(".jpg")
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-t", "30", "-i", str(src), "-vf",
                    "fps=1,scale=200:-2,tile=6x5:padding=4:color=black", "-frames:v", "1", "-q:v", "4", str(out)],
                   timeout=180, check=False)


def create_requests(shop_id: int, kind: str, worlds: list[str], product: dict, market: str, lang: str, note: str,
                    src: Path | None, src_name: str) -> list[int]:
    ids = []
    with core.db() as c:
        for w in worlds:
            cur = c.execute("insert into creas(ts, who, shop_id, kind, world, product, market, lang, note, src, src_name, status, res, dur, cost, updated) "
                            "values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                            (core.now(), core.WHO.get(), shop_id, kind, w, json.dumps(product, ensure_ascii=False), market, lang,
                             note[:4000], str(src) if src else "", (src_name or "")[:200], "attente_script", "480p", 30, cost("480p", 30), core.now()))
            ids.append(cur.lastrowid)
    return ids


def set_script(cid: int, script: str, dur: int | None = None) -> dict:
    r = get(cid)
    if not r:
        raise ValueError("Demande introuvable")
    if r["status"] in ("en_cours",):
        raise ValueError("La vidéo est déjà en cours de génération")
    script = script.strip()
    if len(script) < 40:
        raise ValueError("Script trop court")
    d = max(5, min(int(dur or r["dur"] or 30), 30))
    _set(cid, script=script[:12000], status="script_pret", dur=d, cost=cost(r["res"] or "480p", d), error=None)
    return _row({**get(cid)})


# ---------------- Kie ----------------
async def _kie(method: str, url: str, key: str, body: dict | None = None) -> dict:
    async with httpx.AsyncClient(timeout=60) as h:
        r = await h.request(method, url, headers={"Authorization": "Bearer " + key}, json=body)
    try:
        return r.json()
    except ValueError:
        raise RuntimeError(f"Réponse Kie illisible ({r.status_code})")


async def credits(key: str | None = None):
    key = key or kie_key()
    if not key:
        return None
    j = await _kie("GET", "https://api.kie.ai/api/v1/chat/credit", key)
    return j.get("data") if j.get("code") == 200 else None


async def start(cid: int) -> dict:
    """Lance la génération (après validation). Vérifie la clé, le solde et l'état."""
    r = get(cid)
    if not r:
        raise ValueError("Demande introuvable")
    if r["status"] != "script_pret" and r["status"] != "echec":
        raise ValueError("Il faut d'abord un script prêt")
    if not (r["script"] or "").strip():
        raise ValueError("Pas de script")
    key = kie_key()
    if not key:
        raise ValueError("Ajoute ta clé Kie dans Réglages")
    need = cost(r["res"] or "480p", r["dur"] or 30)
    have = await credits(key)
    if have is None:
        raise ValueError("Kie ne répond pas, réessaie dans un instant")
    if have < need:
        raise ValueError(f"Pas assez de crédits Kie : {round(have)} pour {need} nécessaires (kie.ai/billing)")
    prod = json.loads(r["product"] or "{}")
    inp = {"prompt": r["script"], "resolution": r["res"] or "480p", "aspect_ratio": "9:16", "duration": int(r["dur"] or 30),
           "generate_audio": True}
    if prod.get("image", "").startswith("https://"):
        inp["reference_image_urls"] = [prod["image"]]
    j = await _kie("POST", "https://api.kie.ai/api/v1/jobs/createTask", key, {"model": MODEL, "input": inp})
    if j.get("code") != 200:
        raise ValueError("Kie a refusé : " + str(j.get("msg") or j)[:200])
    _set(cid, status="en_cours", task_id=j["data"]["taskId"], error=None)
    core.log("crea_generate", {"id": cid, "world": r["world"], "cost": need})
    watch(cid)
    return _row({**get(cid)})


def watch(cid: int) -> None:
    if cid in _RUNNING:
        return
    _RUNNING.add(cid)
    asyncio.get_running_loop().create_task(_poll(cid))


async def _poll(cid: int) -> None:
    try:
        delay = 10
        for _ in range(200):  # ~ 40 min max
            r = get(cid)
            if not r or r["status"] != "en_cours" or not r["task_id"]:
                return
            key = kie_key()
            if not key:
                _set(cid, status="echec", error="Clé Kie retirée"); return
            try:
                j = await _kie("GET", "https://api.kie.ai/api/v1/jobs/recordInfo?taskId=" + r["task_id"], key)
                d = j.get("data") or {}
            except Exception:
                d = {}
            st = d.get("state")
            if st == "success":
                urls = json.loads(d.get("resultJson") or "{}").get("resultUrls") or []
                if not urls:
                    _set(cid, status="echec", error="Kie n'a renvoyé aucune vidéo"); return
                out = DIR / f"crea_{cid}.mp4"
                async with httpx.AsyncClient(timeout=300, follow_redirects=True) as h:
                    async with h.stream("GET", urls[0]) as resp:
                        resp.raise_for_status()
                        with out.open("wb") as fh:
                            async for chunk in resp.aiter_bytes(1 << 20):
                                fh.write(chunk)
                _set(cid, status="prete", video=str(out), error=None)
                return
            if st == "fail":
                _set(cid, status="echec", error=f"{d.get('failCode') or ''} {d.get('failMsg') or 'échec Kie'}".strip()[:300]); return
            await asyncio.sleep(delay)
            delay = min(delay + 5, 30)
        _set(cid, status="echec", error="Trop long : vérifie sur kie.ai (Logs)")
    except Exception as e:  # noqa: BLE001
        _set(cid, status="echec", error=str(e)[:300])
    finally:
        _RUNNING.discard(cid)


def resume_all() -> None:
    """Après un redémarrage du serveur : reprend le suivi des vidéos en cours."""
    for r in listing(status="en_cours", limit=50):
        watch(r["id"])


def delete(cid: int) -> None:
    r = get(cid)
    if not r:
        return
    if r["status"] == "en_cours":
        raise ValueError("Attends la fin de la génération")
    with core.db() as c:
        c.execute("delete from creas where id=?", (cid,))
        still = c.execute("select 1 from creas where src=?", (r["src"],)).fetchone()
    for p in [r.get("video")] + ([r["src"], str(Path(r["src"]).with_suffix(".jpg"))] if r.get("src") and not still else []):
        if p:
            Path(p).unlink(missing_ok=True)
