"""Factures fournisseur (Carlota) : une facture = une plage de commandes Shopify."""
import datetime as dt

import core

# Reprises du suivi Carlota (projet ECOM, carlota-suivi.md, 23 déc. 2026)
SEED_POLARK = [
    ("PD20261104", 1002, 1066, 1558.92, None, "paid", "#1019 annulée mais facturée (26,43 €) — à vérifier"),
    ("PD20261105", 1067, 1111, 1069.33, None, "paid", "Payée par acomptes"),
    ("PD20261106", 1112, 1135, 658.66, None, "paid", "637,66 + 21 € (#1124)"),
    ("PD20261109", 1136, 1230, 2524.16, None, "paid", "Acomptes du 4 au 9 nov. : 5 812 € au total"),
    ("PD20261111", 1231, 1273, 1235.97, 1236, "paid", "Remise ajoutée au lieu d'être déduite (61,08 €)"),
    ("PD20261113", 1271, 1328, 1547.36, 1550, "paid", "#1271 facturée deux fois"),
    ("PD20261116", 1329, 1386, 1668.02, 1699, "paid", "Trop-payé de 30,98 €"),
    ("PD20261118", 1387, 1416, 875.01, 875, "paid", ""),
    ("PD20261120", 1417, 1449, 812.34, 813, "paid", ""),
    ("PD20261123", 1450, 1504, 1545.64, 1546, "paid", ""),
    ("PD20261125", 1505, 1545, 1092.03, 1092, "paid", ""),
    ("PD20261127", 1546, 1590, 1337.94, 1338, "paid", ""),
    ("PD20261130", 1591, 1707, 3618.07, 3633, "paid", ""),
    ("PD20261202", 1708, 1766, 1735.82, 1721, "paid", "14,93 € déduits"),
    ("PD20261204", 1767, 1812, 1294.91, 1295, "paid", ""),
    ("PD20261207", 1813, 1894, 2339.50, 2340, "paid", ""),
    ("PD20261209", 1895, 1930, 1036.72, 1037, "paid", ""),
    ("PD20261211", 1931, 1967, 1095.32, 1096, "paid", "#1916 déduite"),
    ("PD20261214", 1968, 2010, 1210.43, 1225, "paid", ""),
    ("PD20261216", 2011, 2041, 811.61, 812, "paid", "14,57 € et #1285 déduits"),
    ("PD20261218", 2042, 2063, 550.18, 550, "paid", ""),
    ("PD20261221", 2064, 2082, 506.80, 507, "paid", ""),
    ("PD20261223", 2083, 2100, 475.98, None, "unpaid", "Reçue le 23 déc., calcul vérifié"),
]

with core.db() as c:
    c.execute("create table if not exists invoices(id integer primary key, shop_id int, ref text, supplier text, date text, "
              "order_from int, order_to int, total real, paid real, status text, note text, paid_at text)")


def seed():
    with core.db() as c:
        if c.execute("select 1 from invoices").fetchone():
            return
        polark = c.execute("select id from shops where name like '%olark%' order by id limit 1").fetchone()
        if not polark:
            return
        for ref, a, b, tot, paid, st, note in SEED_POLARK:
            d = f"{ref[2:6]}-{ref[6:8]}-{ref[8:10]}"
            c.execute("insert into invoices(shop_id, ref, supplier, date, order_from, order_to, total, paid, status, note) values(?,?,?,?,?,?,?,?,?,?)",
                      (polark["id"], ref, "Carlota", d, a, b, tot, paid if paid is not None else (tot if st == "paid" else None), st, note))


def list_(shop_id: int) -> list[dict]:
    seed()
    with core.db() as c:
        return [dict(r) for r in c.execute("select * from invoices where shop_id=? order by date desc, id desc", (shop_id,))]


def get(inv_id: int) -> dict:
    with core.db() as c:
        r = c.execute("select * from invoices where id=?", (inv_id,)).fetchone()
    if not r:
        raise ValueError("facture introuvable")
    return dict(r)


def set_paid(inv_id: int, paid: bool) -> dict:
    inv = get(inv_id)
    with core.db() as c:
        if paid:
            c.execute("update invoices set status='paid', paid=coalesce(paid, total), paid_at=? where id=?", (core.now(), inv_id))
        else:
            c.execute("update invoices set status='unpaid', paid=null, paid_at=null where id=?", (inv_id,))
    core.log("invoice_paid" if paid else "invoice_unpaid", {"ref": inv["ref"]})
    return get(inv_id)


def add(shop_id: int, ref: str, order_from: int, order_to: int, total: float, date: str | None = None, note: str = "") -> dict:
    with core.db() as c:
        cur = c.execute("insert into invoices(shop_id, ref, supplier, date, order_from, order_to, total, paid, status, note) values(?,?,?,?,?,?,?,?,?,?)",
                        (shop_id, ref, "Carlota", date or dt.date.today().isoformat(), order_from, order_to, total, None, "unpaid", note))
        iid = cur.lastrowid
    core.log("invoice_added", {"ref": ref})
    return get(iid)
