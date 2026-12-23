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


ORDERS_Q = """query($n:Int!,$after:String,$q:String){ orders(first:$n, after:$after, query:$q, sortKey:CREATED_AT, reverse:true){
  pageInfo{ hasNextPage endCursor }
  nodes{ id name createdAt displayFinancialStatus displayFulfillmentStatus cancelledAt
    totalPriceSet{ shopMoney{ amount currencyCode } }
    customer{ displayName }
    shippingAddress{ city countryCodeV2 }
    lineItems(first:5){ nodes{ title quantity variantTitle } }
    fulfillments(first:3){ trackingInfo(first:1){ number url company } }
  } } }"""


async def orders(shop_id: int, q: str = "", after: str | None = None, n: int = 50) -> dict:
    d = await gql(shop_id, ORDERS_Q, {"n": n, "after": after, "q": q or None})
    o = d["orders"]
    out = []
    for x in o["nodes"]:
        tr = next((t for f in x["fulfillments"] for t in f["trackingInfo"]), None)
        out.append({
            "id": x["id"].rsplit("/", 1)[-1], "name": x["name"], "created": x["createdAt"],
            "total": x["totalPriceSet"]["shopMoney"]["amount"], "currency": x["totalPriceSet"]["shopMoney"]["currencyCode"],
            "payment": x["displayFinancialStatus"], "fulfillment": x["displayFulfillmentStatus"], "cancelled": bool(x["cancelledAt"]),
            "customer": (x["customer"] or {}).get("displayName") or "",
            "city": (x["shippingAddress"] or {}).get("city") or "", "country": (x["shippingAddress"] or {}).get("countryCodeV2") or "",
            "items": [{"t": i["title"], "v": i["variantTitle"], "q": i["quantity"]} for i in x["lineItems"]["nodes"]],
            "tracking": tr,
        })
    return {"orders": out, "next": o["pageInfo"]["endCursor"] if o["pageInfo"]["hasNextPage"] else None}
