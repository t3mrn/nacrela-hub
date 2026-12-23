"""Connexion Shopify par boutique (app du Dev Dashboard, client credentials grant).

Les identifiants sont collés par l'utilisateur dans Réglages et rangés dans secrets/shopify.json
(jamais renvoyés au navigateur). Le jeton d'accès (valide ~24 h) est redemandé tout seul.
"""
import json
import re
import time

import httpx

import core

FILE = core.SECRETS / "shopify.json"
API = "2026-10"
_tok: dict = {}  # shop_id -> (token, expires_at)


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
    async with httpx.AsyncClient(timeout=20) as h:
        r = await h.post(f"https://{c['domain']}/admin/oauth/access_token", data={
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
    c = c or conf(shop_id)
    tok = await _token(shop_id, c)
    async with httpx.AsyncClient(timeout=30) as h:
        r = await h.post(f"https://{c['domain']}/admin/api/{API}/graphql.json",
                         headers={"X-Shopify-Access-Token": tok}, json={"query": query, "variables": variables or {}})
    if r.status_code == 401:
        _tok.pop(shop_id, None)
        raise ValueError("Jeton Shopify refusé, réessaie")
    d = r.json()
    if d.get("errors"):
        raise ValueError("Shopify : " + str(d["errors"])[:300])
    return d["data"]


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
    shippingAddress{ name address1 address2 zip city countryCodeV2 phone }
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
        "address": {k: a.get(k) or "" for k in ("name", "address1", "address2", "zip", "city", "countryCodeV2", "phone")},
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


async def orders_by_numbers(shop_id: int, nums: list[int]) -> list[dict]:
    """Commandes par numéro (#1002…#1066) : recherche par paquets de 40 noms."""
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
