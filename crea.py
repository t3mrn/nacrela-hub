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


    cols = {r[1] for r in c.execute("pragma table_info(creas)")}
    if "perso_id" not in cols:
        c.execute("alter table creas add column perso_id int")
    if "pimgs" not in cols:
        c.execute("alter table creas add column pimgs text")
    if "parts" not in cols:
        c.execute("alter table creas add column parts text")
    if "keep_audio" not in cols:
        c.execute("alter table creas add column keep_audio int default 0")
    c.execute("create table if not exists persos(id integer primary key, ts text, who text, name text, images text)")

PERSOS = core.DATA / "persos"
PERSOS.mkdir(parents=True, exist_ok=True)
MUSE = "muse/video-2-0"
MUSE_RATE = 6  # crédits/s en 720p (relevé déc. 2026)
MUSE_MAX = 13  # secondes max par génération avec vidéo de référence
MUSE_TOTAL = 39  # au-delà de 13 s, la vidéo est tournée en plusieurs morceaux (13 s max chacun) puis recollée


def kie_key() -> str:
    try:
        return KIE_FILE.read_text().strip()
    except OSError:
        return ""


def cost(res: str, dur: int, world: str = "") -> int:
    if world == "ugc":
        return MUSE_RATE * int(dur)
    return RATE.get(res, 28) * int(dur)


# ---------------- Persos (avatars UGC) ----------------
def persos() -> list[dict]:
    with core.db() as c:
        rows = c.execute("select id, ts, who, name, images from persos order by id desc").fetchall()
    return [{"id": r["id"], "name": r["name"], "n": len(json.loads(r["images"] or "[]"))} for r in rows]


def perso(pid: int) -> dict | None:
    with core.db() as c:
        r = c.execute("select * from persos where id=?", (pid,)).fetchone()
    if not r:
        return None
    d = dict(r); d["images"] = json.loads(d["images"] or "[]")
    return d


def add_perso(name: str, files: list[Path]) -> dict:
    with core.db() as c:
        cur = c.execute("insert into persos(ts, who, name, images) values(?,?,?,?)", (core.now(), core.WHO.get(), name[:40] or "Perso", "[]"))
        pid = cur.lastrowid
    paths = []
    for i, f in enumerate(files[:3]):
        dest = PERSOS / f"p{pid}_{i}{f.suffix.lower()}"
        f.replace(dest)
        paths.append(str(dest))
    with core.db() as c:
        c.execute("update persos set images=? where id=?", (json.dumps(paths), pid))
    return {"id": pid, "name": name, "n": len(paths)}


def del_perso(pid: int) -> None:
    p = perso(pid)
    if not p:
        return
    for x in p["images"]:
        Path(x).unlink(missing_ok=True)
    with core.db() as c:
        c.execute("delete from persos where id=?", (pid,))


def duration(path: Path) -> float:
    import re
    r = subprocess.run(stdin=subprocess.DEVNULL, args=[ffmpeg(), "-nostdin", "-i", str(path)], capture_output=True, text=True, timeout=60)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0


def _row(r) -> dict:
    d = dict(r)
    d["product"] = json.loads(d["product"] or "{}")
    d["has_src"] = bool(d.pop("src", None))
    d["n_pimgs"] = len(json.loads(d.pop("pimgs", None) or "[]"))
    d["has_video"] = bool(d.pop("video", None))
    d["world_name"] = WORLDS.get(d["world"], d["world"])
    d["writing"] = d["id"] in globals().get("_WRITING", set())
    if d.get("perso_id"):
        pz = perso(d["perso_id"])
        d["perso_name"] = pz["name"] if pz else ""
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
    subprocess.run(stdin=subprocess.DEVNULL, args=[ffmpeg(), "-nostdin", "-y", "-loglevel", "error", "-t", "30", "-i", str(src), "-vf",
                    "fps=1,scale=200:-2,tile=6x5:padding=4:color=black", "-frames:v", "1", "-q:v", "4", str(out)],
                   timeout=180, check=False)


def create_requests(shop_id: int, kind: str, worlds: list[str], product: dict, market: str, lang: str, note: str,
                    src: Path | None, src_name: str, perso_id: int | None = None, pimgs: list[str] | None = None,
                    keep_audio: bool = False) -> list[int]:
    ids = []
    ref = min(MUSE_TOTAL, int(duration(src))) if src and src.suffix in (".mp4", ".mov", ".webm", ".m4v") else 0
    with core.db() as c:
        for w in worlds:
            res, dur = ("720p", max(5, ref or MUSE_MAX)) if w == "ugc" else ("480p", 30)
            cur = c.execute("insert into creas(ts, who, shop_id, kind, world, product, market, lang, note, src, src_name, status, res, dur, cost, updated, perso_id, pimgs, keep_audio) "
                            "values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                            (core.now(), core.WHO.get(), shop_id, kind, w, json.dumps(product, ensure_ascii=False), market, lang,
                             note[:4000], str(src) if src else "", (src_name or "")[:200], "attente_script", res, dur, cost(res, dur, w), core.now(),
                             perso_id if w == "ugc" else None, json.dumps(pimgs or []), int(bool(keep_audio))))
            ids.append(cur.lastrowid)
    return ids


def set_script(cid: int, script: str, dur: int | None = None, brand: str = "") -> dict:
    r = get(cid)
    if not r:
        raise ValueError("Demande introuvable")
    if r["status"] in ("en_cours",):
        raise ValueError("La vidéo est déjà en cours de génération")
    script = script.strip()
    if len(script) < 30:
        raise ValueError("Script trop court")
    if r["world"] == "ugc":
        d = r["dur"] or MUSE_MAX  # calé sur la vidéo de référence
    else:
        d = max(5, min(int(dur or r["dur"] or 30), 30))
    _set(cid, script=script[:12000], status="script_pret", dur=d, cost=cost(r["res"] or "480p", d, r["world"]), error=None)
    out = _row({**get(cid)})
    out["a_revoir"] = [] if r["world"] == "ugc" else check_script(script, r["lang"] or "", brand)
    return out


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
    need = cost(r["res"] or "480p", r["dur"] or 30, r["world"])
    have = await credits(key)
    if have is None:
        raise ValueError("Kie ne répond pas, réessaie dans un instant")
    if have < need:
        raise ValueError(f"Pas assez de crédits Kie : {round(have)} pour {need} nécessaires (kie.ai/billing)")
    prod = json.loads(r["product"] or "{}")
    if r["world"] == "ugc":
        import math
        n = max(1, math.ceil(int(r["dur"] or MUSE_MAX) / MUSE_MAX))
        parts = {"n": n, "i": 0, "seg": round(int(r["dur"] or MUSE_MAX) / n, 2), "imgs": None}
        model, inp = MUSE, await _muse_input(r, prod, key, parts)
        _set(cid, parts=json.dumps(parts))
    else:
        model = MODEL
        inp = {"prompt": r["script"], "resolution": r["res"] or "480p", "aspect_ratio": "9:16", "duration": int(r["dur"] or 30),
               "generate_audio": True}
        refs = [await _upload(Path(x), key, "studio") for x in json.loads(r.get("pimgs") or "[]")[:3] if Path(x).is_file()]
        if prod.get("image", "").startswith("https://"):
            refs.append(prod["image"])
        if refs:
            inp["reference_image_urls"] = refs[:4]
    j = await _kie("POST", "https://api.kie.ai/api/v1/jobs/createTask", key, {"model": model, "input": inp})
    if j.get("code") != 200:
        raise ValueError("Kie a refusé : " + str(j.get("msg") or j)[:200])
    _set(cid, status="en_cours", task_id=j["data"]["taskId"], error=None)
    core.log("crea_generate", {"id": cid, "world": r["world"], "cost": need})
    watch(cid)
    return _row({**get(cid)})


async def _upload(path: Path, key: str, folder: str) -> str:
    async with httpx.AsyncClient(timeout=300) as h:
        with path.open("rb") as fh:
            r = await h.post("https://kieai.redpandaai.co/api/file-stream-upload", headers={"Authorization": "Bearer " + key},
                             files={"file": (path.name, fh)}, data={"uploadPath": folder, "fileName": path.name})
    try:
        j = r.json()
    except ValueError:
        raise ValueError("Envoi du fichier chez Kie impossible")
    url = (j.get("data") or {}).get("downloadUrl")
    if not url:
        raise ValueError("Kie a refusé le fichier : " + str(j.get("msg") or j)[:150])
    return url


def _ffrun(args: list, timeout: int = 600) -> None:
    rr = subprocess.run(stdin=subprocess.DEVNULL, args=[ffmpeg(), "-nostdin", "-y", "-loglevel", "error", *args], timeout=timeout,
                        capture_output=True, text=True)
    if rr.returncode != 0:
        raise ValueError("Traitement vidéo impossible : " + (rr.stderr or "").strip()[-200:])


async def _muse_input(r: dict, prod: dict, key: str, parts: dict) -> dict:
    """UGC Muse 2 : avatar (1-3 photos) + photos produit + un morceau de la vidéo de référence (13 s max)."""
    from starlette.concurrency import run_in_threadpool
    p = perso(r["perso_id"] or 0)
    if not p or not p["images"]:
        raise ValueError("Choisis un perso (ses photos) pour l'UGC")
    src = Path(r["src"] or "")
    if not src.is_file() or src.suffix not in (".mp4", ".mov", ".webm", ".m4v"):
        raise ValueError("Il faut une vidéo de référence pour l'UGC")
    i, n, seg = parts["i"], parts["n"], float(parts["seg"])
    ref = DIR / f"ref_{r['id']}_{i}.mp4"
    amap = ["-map", "0:a:0?"] if r.get("keep_audio") else ["-an"]
    await run_in_threadpool(_ffrun, ["-ss", str(i * seg), "-i", str(src), "-t", str(seg), "-map", "0:v:0", *amap,
                                     "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p",
                                     "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ac", "2",
                                     "-b:a", "128k", "-movflags", "+faststart", str(ref)])
    if not parts.get("imgs"):
        imgs = [await _upload(Path(x), key, "studio") for x in p["images"][:3] if Path(x).is_file()]
        imgs += [await _upload(Path(x), key, "studio") for x in json.loads(r.get("pimgs") or "[]")[:max(0, 5 - len(imgs))] if Path(x).is_file()]
        if prod.get("image", "").startswith("https://") and len(imgs) < 5:
            imgs.append(prod["image"])
        parts["imgs"] = imgs[:5]
    vid = await _upload(ref, key, "studio")
    ref.unlink(missing_ok=True)
    prompt = r["script"]
    if n > 1:
        prompt += (f"\n\nThis clip is part {i + 1} of {n} of the same video: same woman, same place, same outfit, same light, "
                   "it continues seamlessly from the previous part.")
    return {"prompt": prompt, "reference_images": parts["imgs"], "reference_videos": [vid], "ratio": "9:16",
            "resolution": "720p", "duration": max(4, round(seg)), "nsfw_checker": True}


async def _download(url: str, out: Path) -> None:
    async with httpx.AsyncClient(timeout=300, follow_redirects=True) as h:
        async with h.stream("GET", url) as resp:
            resp.raise_for_status()
            with out.open("wb") as fh:
                async for chunk in resp.aiter_bytes(1 << 20):
                    fh.write(chunk)


def _finish_ugc(r: dict, files: list[Path], out: Path) -> None:
    """Recolle les morceaux et remet le son de la vidéo de référence (sinon les voix se superposent)."""
    lst = DIR / f"parts_{r['id']}.txt"
    lst.write_text("".join(f"file '{f}'\n" for f in files))
    dur = float(r["dur"] or MUSE_MAX)
    try:
        audio = ["-t", str(dur), "-i", str(r["src"]), "-map", "0:v:0", "-map", "1:a:0?"] if r.get("keep_audio") else ["-map", "0:v:0", "-map", "0:a:0?"]
        _ffrun(["-f", "concat", "-safe", "0", "-i", str(lst), *audio,
                "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p", "-c:v", "libx264",
                "-preset", "veryfast", "-crf", "19", "-c:a", "aac", "-b:a", "192k", "-af", f"afade=t=out:st={max(0, dur - 0.4)}:d=0.4",
                "-t", str(dur), "-movflags", "+faststart", str(out)], timeout=900)
    finally:
        lst.unlink(missing_ok=True)
        for f in files:
            f.unlink(missing_ok=True)


def watch(cid: int) -> None:
    if cid in _RUNNING:
        return
    _RUNNING.add(cid)
    asyncio.get_running_loop().create_task(_poll(cid))


async def _poll(cid: int) -> None:
    try:
        delay = 10
        for _ in range(400):  # ~ 1 h 30 max (plusieurs morceaux)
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
                if r["world"] == "ugc":
                    from starlette.concurrency import run_in_threadpool
                    parts = json.loads(r.get("parts") or '{"n": 1, "i": 0, "seg": 13}')
                    piece = DIR / f"crea_{cid}_p{parts['i']}.mp4"
                    await _download(urls[0], piece)
                    if parts["i"] + 1 < parts["n"]:  # morceau suivant
                        parts["i"] += 1
                        inp = await _muse_input(r, json.loads(r["product"] or "{}"), key, parts)
                        j2 = await _kie("POST", "https://api.kie.ai/api/v1/jobs/createTask", key, {"model": MUSE, "input": inp})
                        if j2.get("code") != 200:
                            _set(cid, status="echec", error="Kie a refusé le morceau suivant : " + str(j2.get("msg") or j2)[:200]); return
                        _set(cid, task_id=j2["data"]["taskId"], parts=json.dumps(parts))
                        delay = 10
                        continue
                    files = [DIR / f"crea_{cid}_p{k}.mp4" for k in range(parts["n"])]
                    await run_in_threadpool(_finish_ugc, r, files, out)
                else:
                    await _download(urls[0], out)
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
        pim = r.get("pimgs") or "[]"
        still_p = pim != "[]" and c.execute("select 1 from creas where pimgs=?", (pim,)).fetchone()
    for p in [r.get("video")] + ([r["src"], str(Path(r["src"]).with_suffix(".jpg"))] if r.get("src") and not still else []) + \
            ([] if still_p else json.loads(pim)):
        if p:
            Path(p).unlink(missing_ok=True)


# ---------------- Skills des créas (envoyés par l'utilisateur dans Réglages, jamais sur GitHub) ----------------
SKILLS = core.DATA / "skills"
SKILLS.mkdir(parents=True, exist_ok=True)
_TXT = (".md", ".txt")


def install_skill(world: str, zpath: Path) -> dict:
    """Garde seulement les textes du skill (SKILL.md, modèles, références). Ni scripts ni clés."""
    import shutil
    import zipfile
    if world not in WORLDS:
        raise ValueError("Style inconnu")
    dest = SKILLS / world
    tmp = SKILLS / (world + ".new")
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir()
    n, total = 0, 0
    with zipfile.ZipFile(zpath) as z:
        for i in z.infolist():
            name = i.filename.replace("\\", "/")
            parts = [p for p in name.split("/") if p]
            if i.is_dir() or not parts or any(p.startswith(".") or p == ".." for p in parts) or not name.lower().endswith(_TXT):
                continue
            if parts[-1].upper() in ("A_LIRE_PAR_CLAUDE.MD",) or i.file_size > 300_000:
                continue
            total += i.file_size
            if total > 2_000_000:
                break
            rel = "/".join(parts[1:] if len(parts) > 1 and any(x.filename.startswith(parts[0] + "/SKILL.md") for x in z.infolist()) else parts)
            out = (tmp / rel).resolve()
            if not str(out).startswith(str(tmp.resolve())):
                continue
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(z.read(i))
            n += 1
    if not (tmp / "SKILL.md").exists():
        shutil.rmtree(tmp, ignore_errors=True)
        raise ValueError("Pas de SKILL.md dans le zip")
    shutil.rmtree(dest, ignore_errors=True)
    tmp.rename(dest)
    return {"world": world, "files": n}


def skills() -> dict:
    out = {}
    for d in SKILLS.iterdir():
        if d.is_dir() and (d / "SKILL.md").exists() and d.name in WORLDS:
            head = (d / "SKILL.md").read_text(errors="replace")[:600]
            name = next((l.split(":", 1)[1].strip() for l in head.splitlines() if l.startswith("name:")), d.name)
            out[d.name] = {"name": name, "files": sum(1 for _ in d.rglob("*") if _.is_file())}
    return out


def remove_skill(world: str) -> None:
    import shutil
    if world in WORLDS:
        shutil.rmtree(SKILLS / world, ignore_errors=True)


def skill_text(world: str, limit: int = 60000) -> str:
    d = SKILLS / world
    if not (d / "SKILL.md").exists():
        return ""
    files = [d / "SKILL.md"] + sorted(p for p in d.rglob("*") if p.is_file() and p.name != "SKILL.md")
    txt = "\n\n".join(f"===== {p.relative_to(d)} =====\n{p.read_text(errors='replace')}" for p in files)
    return txt[:limit]


RISQUE = set("rate commander foire genant gacher trempe trempee poubelle offert offerte pub ordi taf pleuvoir mise motif "
             "etiquette habillee tendance moquer pleurer tort cadre vues photographes".split())


def _norm(s: str) -> list[str]:
    import re
    import unicodedata
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", " ", s).split()


def check_script(script: str, lang: str, brand: str = "") -> list[str]:
    """Relecture gratuite (règles du skill cartoon) : renvoie les points à revoir, sans bloquer."""
    import re
    avis = []
    lignes = [m.strip() for m in re.findall(r"«\s*(.+?)\s*»", script, flags=re.S)]
    if not lignes:
        avis.append("aucune réplique entre « » (normal seulement pour une vidéo sans paroles)")
    for l in lignes:
        if re.search(r"\d|%|€", l):
            avis.append(f"chiffre ou prix à l'oral : « {l} »")
        if len(l.split()) > 12:
            avis.append(f"réplique longue ({len(l.split())} mots) : « {l} »")
        if lang == "fr" and (m := RISQUE & set(_norm(l))):
            avis.append(f"mot souvent déformé ({', '.join(sorted(m))}) : « {l} »")
    b = brand.strip().lower()
    if b and lignes:
        n = sum(l.lower().count(b) for l in lignes)
        if n != 1:
            avis.append(f"la marque est dite {n} fois (il en faut une, à la fin)")
        elif b not in lignes[-1].lower():
            avis.append("la marque n'est pas dans la dernière réplique")
    if "no brand logo" not in script.lower():
        avis.append("la consigne « NO brand logos » manque")
    return avis


# ---------------- Méthodes par défaut (si aucun skill envoyé) ----------------
CREA_METHODE = (
    "Méthode script cartoon 3D (Seedance 2.5, 30 s, vertical) : un héros seul proche du client avec le produit ; "
    "un antagoniste réaliste et méprisant qui dit des phrases qu'on entend vraiment ; 10 à 14 s de vrai dialogue au début ; "
    "un événement extérieur oblige le produit à faire ses preuves ; 2 gros plans du produit qui agit puis un ralenti face caméra ; "
    "l'antagoniste se retourne (« Attends… ça vient d'où ? ») ; fin : le héros regarde la caméra et dit la marque, UNE seule fois. "
    "Dernière réplique finie vers 26-27 s. Mise en scène en anglais, répliques dans la langue du marché entre « », toujours "
    "attribuées (« Léa says in German: « … » »), 4 à 10 mots, un seul personnage à la fois. Style : stylized Pixar-like 3D cartoon. "
    "Personnages figés (coiffure, vêtements plain précis), un seul décor. Écrire « NO brand logos, no text » : zéro logo, même "
    "celui du produit. Aucun chiffre ni prix à l'oral, rien d'inventé (avis, promo, effet), le cartoon ne montre que ce que le "
    "produit fait vraiment. Ne jamais reprendre les images, la voix ou le logo du concurrent : seulement la mécanique.")


UGC_METHODE = (
    "UGC Muse 2 (muse/video-2-0) : prompt court et clair (8 à 14 lignes) : trop de détails abîment la vidéo. "
    "Muse reçoit les photos du perso (@Image1, @Image2…), puis les photos du produit (dernières images), et la vidéo de "
    "référence @Video1. Toujours : 1) « MOST IMPORTANT: the woman is EXACTLY the person of @Image1 (and @Image2), same face from "
    "first to last frame. The person in @Video1 is a different person: copy ONLY her movements, framing and place, NEVER her face, "
    "hair, glasses or clothes. » 2) LE LIEU ET L'ACTION = ceux de @Video1 et de l'idée (ex. si la référence est filmée dans une "
    "voiture, écris « in her car, sitting in the driver's seat »), jamais un autre décor. 3) LE PRODUIT est utilisé exactement comme "
    "il marche selon sa fiche et ses photos (ex. un stylo de vernis : elle peint l'ongle directement avec la pointe du stylo comme un "
    "feutre, NO bottle, NO separate brush), exactement le même que sur les photos, sans logo inventé ; les temps (séchage…) sont "
    "ceux de la fiche, jamais inventés. 4) LE SON : si « son de la référence » est demandé, « She copies @Video1: same moves, same "
    "timing, perfectly lip-synced to the sound of @Video1. Keep exactly the sound of @Video1, no added voice. » ; SINON (par défaut) "
    "« Copy only the movements and timing of @Video1, NOT its sound. She speaks [LANGUE], natural native voice, perfectly lip-synced "
    "to her own words: » puis 2 à 4 répliques courtes et naturelles DANS LA LANGUE DU MARCHÉ entre « », minutées (0-4 s, 4-9 s…), "
    "rien d'inventé (pas de prix ni de chiffre à l'oral). 5) « Natural proportions, head NOT oversized. Raw iPhone footage, not "
    "cinematic, no music, no text, no subtitles. » Logos de marques et sons sous droits = organique seulement.")


# ---------------- Claude écrit les scripts tout seul (clé API Anthropic dans Réglages) ----------------
LANG_NAMES = {"fr": "French (français)", "de": "German (allemand)", "en": "English (anglais)", "it": "Italian (italien)",
              "es": "Spanish (espagnol)", "nl": "Dutch (néerlandais)"}
CLAUDE_FILE = core.DATA / "claude_key"
CLAUDE_MODEL = "claude-sonnet-5-5"
_WRITING: set[int] = set()


def claude_key() -> str:
    try:
        return CLAUDE_FILE.read_text().strip()
    except OSError:
        return ""


def _img_b64(path: str, max_px: int = 1024):
    """Image réduite (JPEG) en base64 pour l'API Claude."""
    import base64
    import tempfile
    out = Path(tempfile.mkstemp(suffix=".jpg", dir=DIR)[1])
    try:
        subprocess.run(stdin=subprocess.DEVNULL, args=[ffmpeg(), "-nostdin", "-y", "-loglevel", "error", "-i", path, "-vf", f"scale='min({max_px},iw)':-2", "-frames:v", "1",
                        "-q:v", "4", str(out)], timeout=60, check=True)
        return base64.b64encode(out.read_bytes()).decode()
    except Exception:
        return None
    finally:
        out.unlink(missing_ok=True)


async def claude_check(key: str) -> bool:
    async with httpx.AsyncClient(timeout=20) as h:
        r = await h.get("https://api.anthropic.com/v1/models", headers={"x-api-key": key, "anthropic-version": "2023-06-01"})
    return r.status_code == 200


async def _claude(key: str, system: str, content: list) -> str:
    async with httpx.AsyncClient(timeout=300) as h:
        r = await h.post("https://api.anthropic.com/v1/messages",
                         headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                         json={"model": CLAUDE_MODEL, "max_tokens": 6000, "system": system, "messages": [{"role": "user", "content": content}]})
    j = r.json()
    if r.status_code != 200:
        raise RuntimeError((j.get("error") or {}).get("message") or f"Claude a répondu {r.status_code}")
    return "".join(b.get("text", "") for b in j.get("content", []) if b.get("type") == "text")


def _brief(r: dict) -> list:
    """Contenu envoyé à Claude : la demande, puis les images (perso, référence, produit)."""
    from starlette.concurrency import run_in_threadpool  # noqa: F401  (appelé depuis un thread)
    prod = json.loads(r["product"] or "{}")
    world = r["world"]
    txt = (f"Demande n°{r['id']} — style : {WORLDS.get(world, world)} ({world}).\n"
           f"Type : {'refaire la pub d’un concurrent (planche jointe)' if r['kind'] == 'multi' else 'idée de l’utilisateur'}\n"
           f"Produit : {prod.get('title') or '?'}\n"
           f"Fiche du produit (comment il marche, à respecter) : {prod.get('desc') or '(non fournie)'}\n"
           f"Marché : {r['market']} — langue des répliques : {LANG_NAMES.get(r['lang'] or 'fr', r['lang'])}\n"
           + (f"Son : {'garder le son de la vidéo de référence (playback)' if r.get('keep_audio') else 'elle parle elle-même dans la langue du marché (NE PAS copier le son de la référence)'}\n" if world == "ugc" else "") +
           f"Durée de la vidéo : {r['dur']} s\n"
           f"Idée / consignes de l'utilisateur : {r['note'] or '(aucune)'}\n")
    content: list = [{"type": "text", "text": txt}]

    def add(label, path):
        b = _img_b64(path)
        if b:
            content.append({"type": "text", "text": label})
            content.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b}})
    if world == "ugc" and r.get("perso_id"):
        pz = perso(r["perso_id"]) or {}
        for i, x in enumerate(pz.get("images", [])[:3], 1):
            add(f"Photo {i} du perso « {pz.get('name', '')} » (= @Image{i} dans Muse) :", x)
    if r.get("src"):
        sheet = str(Path(r["src"]).with_suffix(".jpg"))
        if Path(sheet).is_file():
            add("Planche (1 image par seconde) de la vidéo " + ("de référence à copier (= @Video1) :" if world == "ugc" else "jointe :"), sheet)
        elif Path(r["src"]).suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            add("Image d'inspiration jointe :", r["src"])
    for i, x in enumerate(json.loads(r.get("pimgs") or "[]")[:3], 1):
        add(f"Photo du produit {i} :", x)
    return content


async def write_script(cid: int, extra: str = "") -> None:
    """Claude écrit le script d'une demande en suivant le skill du style, puis le Studio le relit."""
    from starlette.concurrency import run_in_threadpool
    key = claude_key()
    if not key or cid in _WRITING:
        return
    _WRITING.add(cid)
    try:
        r = get(cid)
        if not r or r["status"] in ("en_cours", "prete"):
            return
        world = r["world"]
        skill = skill_text(world) or ("Méthode : " + (UGC_METHODE if world == "ugc" else CREA_METHODE))
        if world == "ugc":
            fmt = ("Écris le prompt Muse 2 final (en anglais, sauf les répliques dans la langue du marché), court et clair, qui "
                   "référence @Image1… pour le perso, les dernières images pour le produit, et @Video1 pour les gestes, le cadrage et le lieu. "
                   "Respecte la ligne « Son » de la demande.")
        else:
            fmt = ("Écris le prompt Seedance 2.5 final et complet (mise en scène en anglais, répliques dans la langue du marché entre « »), "
                   "avec la description anglaise précise du produit d'après sa photo à la place de {{PRODUIT}} et la marque à la place de {{MARQUE}}.")
        system = ("Tu es le scénariste des pubs vidéo IA de la marque. Tu suis le skill ci-dessous à la lettre (recette, modèles, "
                  "mots testés, règles absolues). Ignore ses commandes et scripts Python : le Studio s'occupe de générer. "
                  "Ne jamais inventer de chiffre, d'avis, de promo ou d'effet du produit ; zéro logo ; jamais le visage d'une vraie "
                  "personne d'une vidéo de référence. " + fmt +
                  " Réponds UNIQUEMENT avec le script entre <script> et </script>.\n\n===== SKILL =====\n" + skill)
        content = await run_in_threadpool(_brief, r)
        if extra:
            content.append({"type": "text", "text": "Retouche demandée par l'utilisateur : " + extra[:1500]})
        out = await _claude(key, system, content)
        import re
        m = re.search(r"<script>(.*?)</script>", out, flags=re.S)
        script = (m.group(1) if m else out).strip()
        avis = [] if world == "ugc" else check_script(script, r["lang"] or "")
        if avis:
            content.append({"type": "text", "text": "Ton script :\n" + script + "\n\nLa relecture signale : " + " ; ".join(avis) +
                            ". Corrige ces points et renvoie le script complet entre <script> et </script>."})
            out = await _claude(key, system, content)
            m = re.search(r"<script>(.*?)</script>", out, flags=re.S)
            script = (m.group(1) if m else out).strip() or script
        set_script(cid, script)
        core.log("crea_script_auto", {"id": cid, "world": world})
    except Exception as e:  # noqa: BLE001
        _set(cid, error="Claude n'a pas pu écrire le script : " + str(e)[:250])
    finally:
        _WRITING.discard(cid)


def write_later(ids: list[int]) -> None:
    if not claude_key():
        return
    loop = asyncio.get_running_loop()
    for i in ids:
        loop.create_task(write_script(i))
