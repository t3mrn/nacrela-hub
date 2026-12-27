"""Connexion Shopify par boutique (app du Dev Dashboard, client credentials grant).

Les identifiants sont collés par l'utilisateur dans Réglages et rangés dans secrets/shopify.json
(jamais renvoyés au navigateur). Le jeton d'accès (valide ~24 h) est redemandé tout seul.
"""
import asyncio
import json
import re
import time
from collections import defaultdict

import httpx

import core

FILE = core.SECRETS / "shopify.json"
API = "2026-10"
_tok: dict = {}  # shop_id -> (token, expires_at)
_tok_lock: dict = defaultdict(asyncio.Lock)   # un seul échange de jeton à la fois par boutique
_sem = asyncio.Semaphore(4)                   # 4 requêtes Shopify max en même temps (pas de rafale)
_down: dict = {}                              # shop_id -> pause jusqu'à (après erreurs répétées)
_fails: dict = defaultdict(int)
_http: httpx.AsyncClient | None = None


def _client() -> httpx.AsyncClient:
    """Un seul client HTTP réutilisé (connexions gardées ouvertes = plus rapide, moins de charge)."""
    global _http
    if _http is None or _http.is_closed:
        _http = httpx.AsyncClient(timeout=httpx.Timeout(20, connect=8),
                                  limits=httpx.Limits(max_connections=10, max_keepalive_connections=5))
    return _http


def _all() -> dict:
    try:
        return json.loads(FILE.read_text())
    except Exception:
        return {}


def conf(shop_id: int) -> dict | None:
    return _all().get(str(shop_id))


def status(shop_id: int) -> dict:
    c = conf(shop_id)
    return {"connected": bool(c), "domain": c.get("domain") if c else None, "name": c.get("name") if c else None}


def norm_domain(d: str) -> str:
    d = d.strip().lower()
    d = re.sub(r"^https?://", "", d).split("/")[0]
    if d.startswith("admin.shopify.com"):
        return ""
    if "." not in d:
        d += ".myshopify.com"
    return d


async def _token(shop_id: int, c: dict | None = None, force=False) -> str:
    c = c or conf(shop_id)
    if not c:
        raise ValueError("Boutique Shopify pas connectée (Réglages)")
    t = _tok.get(shop_id)
    if t and not force and t[1] > time.time() + 300:
        return t[0]
    async with _tok_lock[shop_id]:
        t = _tok.get(shop_id)
        if t and not force and t[1] > time.time() + 300:
            return t[0]
        r = await _client().post(f"https://{c['domain']}/admin/oauth/access_token", data={
            "grant_type": "client_credentials", "client_id": c["client_id"], "client_secret": c["client_secret"]})
        if r.status_code >= 300:
            try:
                why = r.json()
                why = why.get("error_description") or why.get("error") or why.get("errors") or why
            except Exception:
                why = r.text[:200]
            raise ValueError(f"Shopify refuse la connexion ({r.status_code}) : {why}")
        d = r.json()
        _tok[shop_id] = (d["access_token"], time.time() + int(d.get("expires_in", 86399)))
        return d["access_token"]


async def gql(shop_id: int, query: str, variables: dict | None = None, c: dict | None = None) -> dict:
    """Appel GraphQL avec sécurités : file d'attente, 3 essais, pause si Shopify sature, coupe-circuit."""
    c = c or conf(shop_id)
    if not c:
        raise ValueError("Boutique Shopify pas connectée (Réglages)")
    if _down.get(shop_id, 0) > time.time():
        raise ValueError("Shopify ne répond pas, nouvel essai dans quelques secondes")
    last = None
    for attempt in range(3):
        try:
            tok = await _token(shop_id, c, force=attempt > 0 and isinstance(last, PermissionError))
            async with _sem:
                r = await _client().post(f"https://{c['domain']}/admin/api/{API}/graphql.json",
                                         headers={"X-Shopify-Access-Token": tok}, json={"query": query, "variables": variables or {}})
            if r.status_code == 401:
                _tok.pop(shop_id, None)
                last = PermissionError("jeton expiré")
                continue
            if r.status_code == 429 or r.status_code >= 500:
                last = ValueError(f"Shopify occupé ({r.status_code})")
                await asyncio.sleep(float(r.headers.get("Retry-After", 1 + attempt * 2)))
                continue
            d = r.json()
            errs = d.get("errors") or []
            if any((e.get("extensions") or {}).get("code") == "THROTTLED" for e in errs if isinstance(e, dict)):
                last = ValueError("Shopify limite les requêtes")
                await asyncio.sleep(2 + attempt * 2)
                continue
            if errs:
                raise ValueError("Shopify : " + str(errs)[:300])
            _fails[shop_id] = 0
            return d["data"]
        except (httpx.TimeoutException, httpx.TransportError) as e:
            last = ValueError("Shopify ne répond pas (réseau)")
            await asyncio.sleep(1 + attempt)
    _fails[shop_id] += 1
    if _fails[shop_id] >= 3:            # 3 échecs d'affilée : on laisse Shopify tranquille 60 s
        _down[shop_id] = time.time() + 60
        _fails[shop_id] = 0
    raise last if isinstance(last, ValueError) else ValueError("Shopify : jeton refusé")


async def connect(shop_id: int, domain: str, client_id: str, client_secret: str) -> dict:
    dom = norm_domain(domain)
    if not dom.endswith(".myshopify.com"):
        raise ValueError("Mets l'adresse en .myshopify.com (ex. heb5z7-xp.myshopify.com)")
    c = {"domain": dom, "client_id": client_id.strip(), "client_secret": client_secret.strip()}
    _tok.pop(shop_id, None)
    d = await gql(shop_id, "{ shop { name currencyCode ianaTimezone } }", c=c)
    c["name"] = d["shop"]["name"]
    allc = _all()
    allc[str(shop_id)] = c
    FILE.write_text(json.dumps(allc))
    FILE.chmod(0o600)
    return {"name": c["name"], "domain": dom}


def disconnect(shop_id: int) -> None:
    allc = _all()
    allc.pop(str(shop_id), None)
    FILE.write_text(json.dumps(allc))
    _tok.pop(shop_id, None)


ORDER_FIELDS = """id name createdAt displayFinancialStatus displayFulfillmentStatus cancelledAt closed note
    totalPriceSet{ shopMoney{ amount currencyCode } }
    subtotalLineItemsQuantity
    customer{ displayName email }
    shippingAddress{ name address1 address2 zip city countryCodeV2 }
    shippingLine{ title }
    lineItems(first:10){ nodes{ title quantity variantTitle sku originalUnitPriceSet{ shopMoney{ amount } } image{ url(transform:{maxWidth:160,maxHeight:160}) } } }
    fulfillments(first:3){ trackingInfo(first:1){ number url company } }"""
ORDERS_Q = "query($n:Int!,$after:String,$q:String){ orders(first:$n, after:$after, query:$q, sortKey:CREATED_AT, reverse:true){ pageInfo{ hasNextPage endCursor } nodes{ " + ORDER_FIELDS + " } } }"


def _order(x: dict) -> dict:
    tr = next((t for f in x["fulfillments"] for t in f["trackingInfo"]), None)
    a = x.get("shippingAddress") or {}
    return {
        "id": x["id"].rsplit("/", 1)[-1], "name": x["name"], "created": x["createdAt"],
        "total": x["totalPriceSet"]["shopMoney"]["amount"], "currency": x["totalPriceSet"]["shopMoney"]["currencyCode"],
        "payment": x["displayFinancialStatus"], "fulfillment": x["displayFulfillmentStatus"],
        "cancelled": bool(x["cancelledAt"]), "closed": bool(x.get("closed")), "note": x.get("note") or "",
        "qty": x.get("subtotalLineItemsQuantity") or sum(i["quantity"] for i in x["lineItems"]["nodes"]),
        "shipping": (x.get("shippingLine") or {}).get("title") or "",
        "customer": (x["customer"] or {}).get("displayName") or a.get("name") or "",
        "email": (x["customer"] or {}).get("email") or "",
        "address": {k: a.get(k) or "" for k in ("name", "address1", "address2", "zip", "city", "countryCodeV2")},
        "city": a.get("city") or "", "country": a.get("countryCodeV2") or "",
        "items": [{"t": i["title"], "v": i["variantTitle"], "q": i["quantity"], "sku": i.get("sku") or "",
                   "price": (i.get("originalUnitPriceSet") or {}).get("shopMoney", {}).get("amount"),
                   "img": (i.get("image") or {}).get("url")} for i in x["lineItems"]["nodes"]],
        "tracking": tr,
    }


async def orders(shop_id: int, q: str = "", after: str | None = None, n: int = 50) -> dict:
    d = await gql(shop_id, ORDERS_Q, {"n": n, "after": after, "q": q or None})
    o = d["orders"]
    return {"orders": [_order(x) for x in o["nodes"]], "next": o["pageInfo"]["endCursor"] if o["pageInfo"]["hasNextPage"] else None}


SIG_Q = "{ orders(first:20, sortKey:UPDATED_AT, reverse:true){ nodes{ id updatedAt displayFinancialStatus displayFulfillmentStatus closed cancelledAt } } }"


async def signature(shop_id: int) -> tuple:
    """Requête légère (20 commandes, pas d'images) pour savoir si quelque chose a bougé."""
    d = await gql(shop_id, SIG_Q)
    return tuple((o["id"], o["updatedAt"], o["displayFinancialStatus"], o["displayFulfillmentStatus"], o["closed"], bool(o["cancelledAt"]))
                 for o in d["orders"]["nodes"])


async def orders_by_numbers(shop_id: int, nums: list[int]) -> list[dict]:
    """Commandes par numéro (#1002…#1066) : recherche par paquets de 40 noms."""
    nums = nums[:400]                    # garde-fou : une facture ne couvre jamais plus de 400 commandes
    out = []
    for i in range(0, len(nums), 40):
        chunk = nums[i:i + 40]
        q = " OR ".join(f"name:{n}" for n in chunk)
        after = None
        while True:
            d = await orders(shop_id, q, after, 100)
            out += d["orders"]
            if not d["next"]:
                break
            after = d["next"]
    want = {f"#{n}" for n in nums}
    seen, res = set(), []
    for o in sorted(out, key=lambda o: o["name"]):
        if o["name"] in want and o["name"] not in seen:
            seen.add(o["name"]); res.append(o)
    return res

PRODUCTS_Q = "{ products(first:50, sortKey:TITLE, query:\"status:active\"){ nodes{ id title description(truncateAt:900) featuredMedia{ preview{ image{ url(transform:{maxWidth:160}) full: url(transform:{maxWidth:1600}) } } } variants(first:10){ nodes{ id title price } } } } }"


async def products(shop_id: int) -> list[dict]:
    """Produits actifs de la boutique (pour l'onglet Créatives)."""
    d = await gql(shop_id, PRODUCTS_Q)
    out = []
    for p in d["products"]["nodes"]:
        img = ((p.get("featuredMedia") or {}).get("preview") or {}).get("image") or {}
        out.append({"id": p["id"], "title": p["title"], "image": img.get("url"), "full": img.get("full"), "desc": p.get("description") or "",
                    "variants": [{"id": v["id"], "title": v["title"], "price": v["price"]} for v in p["variants"]["nodes"]]})
    return out
