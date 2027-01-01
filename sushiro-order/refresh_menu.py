#!/usr/bin/env python3
"""Fetch all currently listed items from the three official Sushiro store menus.
No third-party dependencies. Writes a complete, validated UTF-8 JSON snapshot.
Usage: python3 refresh_menu.py --output menu-data.json [--previous menu-data.json]
"""
import argparse, concurrent.futures, datetime, json, pathlib, re, sys, urllib.request
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

STORES = [
    ("横浜中田町店", "120円〜", "https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=689"),
    ("府中くるる店", "130円〜", "https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=680"),
    ("新宿東口店", "150円〜", "https://www.akindo-sushiro.co.jp/menu/menu_detail/?s_id=876"),
]
CATEGORY_MAP = {"フェア商品": "フェア・限定", "サイドメニュー": "サイド",
                "お持ち帰りメニュー": "お持ち帰り"}
ALIASES = {"厳選まぐろ赤身":"マグロ 鮪 赤身","サーモン":"鮭 さけ","いか":"イカ 烏賊",
    "赤えび":"エビ 海老","えび":"エビ 海老","たまご":"玉子 卵","ねぎまぐろ軍艦":"ネギトロ ねぎとろ",
    "小粒納豆軍艦":"納豆 なっとう","特ネタ大とろ":"大トロ おおとろ 鮪",
    "天然インド鮪中とろ":"中トロ まぐろ","フライドポテト":"ポテト","茶碗蒸し":"ちゃわんむし",
    "生ビール ジョッキ":"ビール"}

def clean(s):
    return " ".join(s.split())

def base36(n):
    chars = "0123456789abcdefghijklmnopqrstuvwxyz"
    result = ""
    while n:
        n, rem = divmod(n, 36)
        result = chars[rem] + result
    return result or "0"

def stable_id(name):
    # Compatible with the app's v1 menu IDs (FNV-1a on JS charCodeAt).
    h = 2166136261
    for char in name:
        val = ord(char)
        if val > 0xffff:
            val = 0xd800 + ((val - 0x10000) >> 10)
        h = ((h ^ val) * 16777619) & 0xffffffff
    return "s" + base36(h)

class MenuParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.tabs = []
        self.groups = []
        self.active_group = None
        self.active_item = None
    def handle_starttag(self, tag, attrs):
        if tag != "div":
            return
        a = dict(attrs); classes = set(a.get("class", "").split())
        frame = {"kind": "", "text": []}
        if "category-tab__item" in classes:
            frame["kind"] = "tab"
        elif "menu-items" in classes:
            if self.active_group is not None:
                raise ValueError("Nested menu group")
            self.active_group = []
            frame["kind"] = "group"
        elif "menu-item" in classes and self.active_group is not None and a.get("data-target"):
            if self.active_item is not None:
                raise ValueError("Nested menu item")
            self.active_item = {"officialId": a["data-target"]}
            frame["kind"] = "item"
        elif self.active_item is not None:
            for key in ("name", "price"):
                if "menu-item__" + key in classes:
                    frame["kind"] = key
        self.stack.append(frame)
    def handle_data(self, data):
        for frame in reversed(self.stack):
            if frame["kind"] in ("tab", "name", "price"):
                frame["text"].append(data)
                break
    def handle_endtag(self, tag):
        if tag != "div" or not self.stack:
            return
        f = self.stack.pop()
        kind = f["kind"]
        if kind == "tab":
            self.tabs.append(clean("".join(f["text"])))
        elif kind in ("name", "price") and self.active_item is not None:
            self.active_item[kind] = clean("".join(f["text"]))
        elif kind == "item":
            self.active_group.append(self.active_item)
            self.active_item = None
        elif kind == "group":
            self.groups.append(self.active_group)
            self.active_group = None

def fetch_store(store):
    title, tier, url = store
    req = urllib.request.Request(url, headers={"User-Agent":"SushiroMenuSnapshot/1.0", "Accept":"text/html"})
    with urllib.request.urlopen(req, timeout=35) as r:
        if r.status != 200:
            raise ValueError(f"{title}: HTTP {r.status}")
        content = r.read(8_000_000).decode("utf-8")
    if title not in content:
        raise ValueError(f"{title}: unexpected page")
    parser = MenuParser()
    parser.feed(content)
    parser.close()
    if not parser.tabs or len(parser.tabs) != len(parser.groups):
        raise ValueError(f"{title}: categories mismatch: {len(parser.tabs)} vs {len(parser.groups)}")
    required = {"にぎり", "軍艦・巻物", "サイドメニュー", "ドリンク", "デザート"}
    if not required.issubset(parser.tabs):
        raise ValueError(f"{title}: missing main categories")
    records = []
    for cat, items in zip(parser.tabs, parser.groups):
        cat = CATEGORY_MAP.get(cat, cat)
        for i in items:
            name = i.get("name", "")
            price = re.fullmatch(r"([0-9,]+)\s*円\s*[(（]\s*税込\s*[)）]", i.get("price", ""))
            if not name or not price:
                raise ValueError(f"{title}: unreadable name/price: {i}")
            v = int(price[1].replace(",", ""))
            if not 0 <= v <= 999999:
                raise ValueError(f"{title}: invalid price")
            records.append({"name":name, "cat":cat, "price":v, "officialId":i["officialId"]})
    if len(records) < 100:
        raise ValueError(f"{title}: incomplete snapshot ({len(records)})")
    return records

def merge(store_rows, previous):
    # Same name/price variants may appear in multiple tabs. Prefer the non-fair tab
    # for regular items; separate conflicting categories or official IDs.
    prev = {(r["name"], r["cat"]):r["id"] for r in previous.get("rows", [])}
    prev_name = {r["name"]:r["id"] for r in previous.get("rows", [])}
    data = {}
    for profile, items in enumerate(store_rows):
        for item in items:
            name, cat, price = item["name"], item["cat"], item["price"]
            # Key by exact name, unless this profile contains another price for the name.
            key = name
            existing = data.get(key)
            if existing and existing["prices"][profile] not in (None, price):
                key = name + "\n" + cat + "\n" + item["officialId"]
            if key not in data:
                data[key] = {"name":name,"cat":cat,"prices":[None,None,None],"alias":ALIASES.get(name,"")}
            r = data[key]
            if r["prices"][profile] not in (None,price):
                raise ValueError(f"Conflicting duplicate: {name}")
            r["prices"][profile] = price
            if r["cat"] == "フェア・限定" and cat != "フェア・限定":
                r["cat"] = cat
    used = set()
    rows=[]
    for key,r in data.items():
        old = prev.get((r["name"],r["cat"])) or prev_name.get(r["name"])
        ident = old if old and old not in used else stable_id(key)
        if ident in used:
            ident = stable_id(key+"\n"+r["cat"])
        if ident in used:
            raise ValueError(f"ID collision: {key}")
        used.add(ident); r["id"]=ident; rows.append(r)
    return rows

def main():
    args = argparse.ArgumentParser()
    args.add_argument("--output", required=True, type=pathlib.Path)
    args.add_argument("--previous", type=pathlib.Path)
    p = args.parse_args()
    previous = json.loads(p.previous.read_text("utf-8")) if p.previous and p.previous.exists() else {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        store_rows = list(pool.map(fetch_store, STORES))
    rows = merge(store_rows, previous)
    counts = [sum(r["prices"][i] is not None for r in rows) for i in range(3)]
    old_counts = previous.get("counts", [])
    if len(old_counts) == 3 and any(new < old*0.75 for new,old in zip(counts,old_counts)):
        raise ValueError(f"Unexpected large drop; retain last successful snapshot: {old_counts} -> {counts}")
    snapshot = {"schema":1,"updatedAt":datetime.datetime.now(ZoneInfo("Asia/Tokyo")).isoformat(timespec="seconds"),
        "sources":[{"name":s[0],"tier":s[1],"url":s[2]} for s in STORES],
        "counts":counts,"rows":rows}
    p.output.parent.mkdir(parents=True,exist_ok=True)
    temp=p.output.with_suffix(p.output.suffix+".tmp")
    temp.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",",":"))+"\n","utf-8")
    temp.replace(p.output)
    print(f"{snapshot['updatedAt']}: {len(rows)} unique items; per-store counts {counts}",file=sys.stderr)

if __name__ == "__main__":
    main()
