"""Nacrela Hub: MCP server (Claude connector) + private studio web app, on one process.
Host mcp.<domain> -> MCP + /setup ; host studio.<domain> -> web app (webapp.py)."""
import hmac
import json
import os

import uvicorn
from mcp.server.fastmcp import FastMCP
try:
    from mcp.server.fastmcp import Image
except ImportError:  # vieille version du SDK : on enverra seulement le texte
    Image = None
from mcp.server.transport_security import TransportSecuritySettings

import core
import crea
from core import CONFIGURED, DOMAIN, SECRETS, TOKENS, WHO, CFG_FILE, log

mcp = FastMCP(
    "Nacrela Hub",
    instructions=(
        "Outils de la marque Nacrela Studio. Drive partagé des créas + publication sur les réseaux "
        "(Instagram, Facebook, TikTok, YouTube, X) via Upload-Post. Snapchat n'est pas géré ici. "
        "Plusieurs shops possibles : shops() les liste, shop_id=0 = le premier (Nacrela Studio). "
        "Avant de publier ou planifier, toujours récapituler (fichier, réseaux, texte, heure) et "
        "attendre un oui explicite de l'utilisateur. Heures en Europe/Berlin par défaut. "
        "Interface web privée : https://" + core.STUDIO_DOMAIN + ". "
        "CONTEXTE : Nacrela Studio vend un stylo vernis à ongles (marché allemand, nacrelastudio.com, Shopify). "
        "Deux associés utilisent ce serveur : Téo (id teo) et Jules (id pote) ; chacun a son propre jeton, "
        "les actions sont journalisées à son nom (outil journal). Les vidéos sont dans le dossier Google Drive partagé "
        "« Nacrela Créas » ; ce qu'on ajoute ou supprime sur le site ou ici apparaît chez l'autre en quelques secondes. "
        "Le serveur tourne sur un VPS Hostinger (Ubuntu) ; ces outils sont la seule porte d'accès voulue : "
        "pas d'accès shell, pas de mots de passe. Workflow type : drive_list pour voir les créas, best_times pour "
        "l'horaire, récap + oui, publish (ou planification), puis post_status / history / post_stats pour suivre. "
        "YouTube : seulement des Shorts (vidéo verticale, 3 min max), pas de #shorts dans le titre. "
        "Réponds en français, court."),
    stateless_http=True,
    json_response=True,
    transport_security=TransportSecuritySettings(
        enable_dns_rebinding_protection=True, allowed_hosts=[DOMAIN, f"{DOMAIN}:443", "127.0.0.1:8000"],
        allowed_origins=[f"https://{DOMAIN}"]),
)


def _shop(shop_id: int = 0) -> dict:
    return core.shop(shop_id or None)


@mcp.tool()
def shops() -> list[dict]:
    """Liste les shops (marques) gérés : nom, profil Upload-Post, dossier Drive."""
    return core.shops()


@mcp.tool()
def drive_list(folder_id: str = "", query: str = "", shop_id: int = 0) -> dict:
    """Liste les fichiers et sous-dossiers d'un dossier Drive (dossier du shop si folder_id vide).
    query = texte à chercher dans le nom (optionnel)."""
    fid = folder_id or _shop(shop_id)["folder_id"]
    return {"folder_id": fid, "files": core.list_folder(fid, query)}


@mcp.tool()
def drive_create_folder(name: str, parent_id: str = "", shop_id: int = 0) -> dict:
    """Crée un dossier dans le Drive (dans parent_id, ou dans le dossier du shop)."""
    f = core.drive.files().create(body={"name": name, "mimeType": core.FOLDER_MIME,
                                        "parents": [parent_id or _shop(shop_id)["folder_id"]]},
                                  fields="id,name", supportsAllDrives=True).execute()
    log("drive_create_folder", f)
    return f


@mcp.tool()
def drive_move(file_id: str, to_folder_id: str) -> dict:
    """Déplace un fichier vers un autre dossier (pour trier les créas)."""
    return core.move(file_id, to_folder_id)


@mcp.tool()
def drive_rename(file_id: str, new_name: str) -> dict:
    """Renomme un fichier ou dossier du Drive."""
    return core.rename(file_id, new_name)


@mcp.tool()
def social_accounts() -> dict:
    """Montre les profils Upload-Post et leurs comptes sociaux connectés."""
    return core.up.list_users()


@mcp.tool()
def publish(file_ids: list[str], platforms: list[str], caption: str = "",
            scheduled_at: str = "", timezone: str = "",
            titles: dict[str, str] | None = None, youtube_description: str = "",
            tiktok_privacy: str = "", first_comment: str = "", move_to_folder_id: str = "",
            shop_id: int = 0) -> dict:
    """Publie (ou planifie) une créa du Drive sur les réseaux du shop.
    file_ids: 1 vidéo, ou 1 à 10 photos (carrousel).
    platforms: parmi instagram, facebook, tiktok, youtube, x, threads, pinterest.
    caption: texte par défaut. titles: texte par réseau, ex {"tiktok":"...","youtube":"..."} (YouTube exige un titre).
    scheduled_at: date/heure ISO sans fuseau ex 2026-12-24T17:00 (vide = maintenant). timezone: défaut Europe/Berlin.
    tiktok_privacy: PUBLIC_TO_EVERYONE, SELF_ONLY... (vide = réglage du compte).
    move_to_folder_id: dossier Drive où ranger le fichier une fois envoyé.
    À appeler seulement après un oui explicite de l'utilisateur sur le récap."""
    return core.do_publish(_shop(shop_id), file_ids, platforms, caption, scheduled_at, timezone, titles,
                           youtube_description, tiktok_privacy, first_comment, move_to_folder_id)


@mcp.tool()
def post_status(request_id: str = "", job_id: str = "") -> dict:
    """Statut d'une publication (request_id) ou d'une publication planifiée (job_id)."""
    return core.up.get_job_status(job_id) if job_id else core.up.get_status(request_id)


@mcp.tool()
def scheduled_list() -> dict:
    """Liste les publications planifiées."""
    return core.up.list_scheduled()


@mcp.tool()
def scheduled_cancel(job_id: str) -> dict:
    """Annule une publication planifiée. Seulement après accord explicite de l'utilisateur."""
    r = core.up.cancel_scheduled(job_id)
    log("scheduled_cancel", {"job_id": job_id, "result": r})
    return r


@mcp.tool()
def history(page: int = 1, limit: int = 20) -> dict:
    """Historique des publications envoyées."""
    return core.up.get_history(page=page, limit=limit)


@mcp.tool()
def account_stats(platforms: list[str], facebook_page_id: str = "", shop_id: int = 0) -> dict:
    """Stats des comptes (abonnés, vues, portée...) pour instagram, tiktok, youtube, facebook, x."""
    return core.up.get_analytics(_shop(shop_id)["up_user"], platforms=platforms, page_id=facebook_page_id or None)


@mcp.tool()
def post_stats(request_id: str, platform: str = "") -> dict:
    """Stats d'une publication précise (vues, likes, commentaires...)."""
    return core.up.get_post_analytics(request_id, platform=platform or None)


@mcp.tool()
def best_times(platform: str, shop_id: int = 0) -> dict:
    """Meilleures heures de publication suggérées pour un réseau."""
    return core.up.get_best_times(_shop(shop_id)["up_user"], platform)


@mcp.tool()
def journal(limit: int = 30) -> list[dict]:
    """Journal des actions faites via ce serveur (qui a publié/planifié/trié quoi)."""
    with core.db() as c:
        rows = c.execute("select ts,who,action,detail from journal order by ts desc limit ?", (limit,)).fetchall()
    return [dict(r) for r in rows]


# ---------------- Créatives IA (onglet Créatives du Studio) ----------------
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
    "UGC Muse 2 (muse/video-2-0) : le prompt doit rester COURT (6 à 10 lignes) : trop de détails abîment la vidéo. "
    "Muse reçoit les photos du perso (@Image1, @Image2…), la photo du produit en dernière image, et la vidéo de référence "
    "@Video1 (gestes, timing, son). Structure : 1) « MOST IMPORTANT: the woman is EXACTLY the person of @Image1 and @Image2, "
    "same face from first to last frame. The person in @Video1 is a different person: copy ONLY her movements, NEVER her face. » "
    "2) « She copies @Video1: same moves, same timing, same mouth movements, perfectly lip-synced to the sound of @Video1. » "
    "3) l'histoire voulue en une ou deux phrases simples, avec le produit de la dernière image tenu ou montré (exactement "
    "le même, sans logo inventé). 4) « Natural proportions, head NOT oversized. Raw iPhone footage, not cinematic. Keep exactly "
    "the sound of @Video1, no added voice, no text, no subtitles. » Ne jamais utiliser le visage d'une vraie personne sans son "
    "accord ; logos de marques et sons sous droits = organique seulement.")


@mcp.tool()
def creas_a_scripter(shop_id: int = 0, limit: int = 3) -> list:
    """Demandes de créatives faites dans le Studio qui attendent leur script.
    kind=multi : refaire la pub d'un concurrent (planche 1 image/s fournie) dans l'univers demandé (world).
    kind=idee : l'utilisateur a écrit son idée en vrac dans note, dans le style demandé (world) ; une photo ou
    vidéo d'inspiration peut être jointe. Renvoie pour chacune : id, kind, style, produit, marché, langue, note. Écris ensuite UN script par demande avec
    crea_ecrire_script, en suivant la méthode donnée ici. Ne lance aucune génération."""
    rows = crea.listing(_shop(shop_id)["id"], status="attente_script", limit=max(1, min(limit, 5)))
    skills = {w: crea.skill_text(w) for w in {r["world"] for r in rows}}
    out: list = [{"demandes": rows,
                  "a_faire": "Pour chaque demande, suis le skill de son style (ci-dessous) à la lettre pour écrire le script : "
                             "recette, modèles, mots testés, règles absolues. Dans le Studio, ignore les commandes et scripts "
                             "Python du skill (vérification, génération, montage) : écris seulement le script final, prompt "
                             "Seedance complet avec {{PRODUIT}} déjà remplacé par une description anglaise précise du produit "
                             "(d'après son titre et sa photo) et {{MARQUE}} par la marque. Montre le script et le coût à "
                             "l'utilisateur, puis enregistre-le avec crea_ecrire_script.",
                  "skills": {w: (t or ("Pas de skill envoyé pour ce style. Méthode : " + (UGC_METHODE if w == "ugc" else CREA_METHODE)))
                             for w, t in skills.items()}}]
    for r in rows:
        full = crea.get(r["id"])
        sheet = full and full["src"] and os.path.splitext(full["src"])[0] + ".jpg"
        if Image and sheet and os.path.isfile(sheet):
            out.append(f"Planche (1 image/s) de la vidéo de la demande {r['id']} :")
            out.append(Image(path=sheet))
        for i, x in enumerate(json.loads(full.get("pimgs") or "[]")[:3], 1):
            if Image and os.path.isfile(x):
                out.append(f"Photo du produit {i} (demande {r['id']}) : décris-le d'après ces photos, exactement pareil :")
                out.append(Image(path=x))
        if Image and r["world"] == "ugc" and full.get("perso_id"):
            pz = crea.perso(full["perso_id"])
            for i, x in enumerate((pz or {}).get("images", [])[:2], 1):
                if os.path.isfile(x):
                    out.append(f"Perso « {pz['name']} », photo {i} (@Image{i}) :")
                    out.append(Image(path=x))
    return out


@mcp.tool()
def crea_ecrire_script(crea_id: int, script: str, duree_s: int = 30, marque: str = "") -> dict:
    """Enregistre le script (prompt Seedance complet, prêt à générer) d'une demande. Elle passe en
    « script prêt » : l'utilisateur le relit dans le Studio (Créatives → Mes créas), voit le coût, et valide.
    Renvoie « a_revoir » (relecture automatique : chiffres à l'oral, répliques trop longues, mots à risque,
    marque dite plus d'une fois, consigne NO brand logos) : corrige et réenregistre si besoin."""
    return crea.set_script(crea_id, script, duree_s, marque)


@mcp.tool()
def creas_liste(shop_id: int = 0) -> list[dict]:
    """Toutes les créatives IA de la boutique avec leur état (attente_script, script_pret, en_cours, prete, echec)."""
    return crea.listing(_shop(shop_id)["id"])


@mcp.tool()
async def crea_generer(crea_id: int, oui_explicite: bool = False) -> dict:
    """Lance la génération Kie (dépense des crédits : environ 28 crédits par seconde en 480p, 840 pour 30 s).
    À appeler SEULEMENT après avoir montré le coût et reçu un « oui » explicite de l'utilisateur."""
    if not oui_explicite:
        return {"error": "Montre d'abord le coût et attends un oui explicite."}
    return await crea.start(crea_id)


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


def dispatcher(mcp_app, web_app):
    async def app(scope, receive, send):
        if scope["type"] == "http":
            host = dict(scope.get("headers") or []).get(b"host", b"").decode().split(":")[0]
            if host == core.STUDIO_DOMAIN:
                await web_app(scope, receive, send)
                return
        await mcp_app(scope, receive, send)
    return app


if __name__ == "__main__":
    import webapp
    uvicorn.run(dispatcher(with_auth(mcp.streamable_http_app()), webapp.app), host="127.0.0.1", port=8000,
                proxy_headers=True, forwarded_allow_ips="127.0.0.1", timeout_graceful_shutdown=2)
