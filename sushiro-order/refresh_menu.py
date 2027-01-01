#!/usr/bin/env python3
"""Nationwide official Sushiro menu audit. Standard library only.
Daily: python3 refresh_menu.py --previous menu-data.json --output menu-data-new.json
Offline assembly for verified audit fixtures: add --offline-audit DIRECTORY.
"""
import argparse, collections, concurrent.futures, datetime, gzip, hashlib, json, pathlib, re, sys, time, urllib.request, unicodedata
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

BASE="https://www.akindo-sushiro.co.jp/menu/"
REFERENCES=["689","680","876","1014"]
TIERS=[120,130,150,170]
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


class DirectoryParser(HTMLParser):
    def __init__(self,pref):
        super().__init__(convert_charrefs=True);self.pref=pref;self.current=None;self.capture=False;self.results=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="a":
            m=re.search(r"menu_detail/\?s_id=(\d+)",a.get("href",""))
            self.current={"id":m[1],"name":"","address":"","pref":self.pref} if m else None
        if self.current is not None and tag=="div":
            for key in ("name","address"):
                if "common-shop-list__"+key in a.get("class","").split():self.capture=key
        if self.capture and tag=="br":self.current[self.capture]+=" "
    def handle_data(self,data):
        if self.capture and self.current is not None:self.current[self.capture]+=data
    def handle_endtag(self,tag):
        if tag=="div" and self.capture:self.capture=False
        if tag=="a" and self.current:
            self.current["name"]=clean(self.current["name"])
            self.current["address"]=clean(self.current["address"])
            if self.current["name"]:self.results.append(self.current)
            self.current=None;self.capture=False

def request_html(url):
    last=None
    for attempt in range(2):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"SushiroMenuSnapshot/1.3","Accept":"text/html","Accept-Encoding":"gzip"})
            with urllib.request.urlopen(req,timeout=20) as r:
                if r.status!=200:raise ValueError(f"HTTP {r.status}")
                d=r.read(8_000_000)
                if r.headers.get("Content-Encoding")=="gzip":d=gzip.decompress(d)
            return d.decode("utf-8")
        except Exception as e:
            last=e
            if attempt==0:time.sleep(.8)
    raise ValueError(str(last))

def fetch_directory(pref):
    p=DirectoryParser(pref);p.feed(request_html(BASE+"?pref="+str(pref)));p.close()
    if not p.results:raise ValueError(f"Prefecture {pref}: directory missing")
    return p.results

def fetch_store(store):
    title=store["name"].split("\n")[0].split("（")[0].split(" (")[0]
    content=request_html(BASE+"menu_detail/?s_id="+store["id"])
    if title not in content:raise ValueError("Store name mismatch")
    p=MenuParser();p.feed(content);p.close()
    if not p.tabs or len(p.tabs)!=len(p.groups):raise ValueError("Category/group count mismatch")
    if not {"にぎり","軍艦・巻物","サイドメニュー","ドリンク","デザート"}.issubset(p.tabs):raise ValueError("Missing major categories")
    records=[]
    for category,items in zip(p.tabs,p.groups):
        if category in ("にぎり","軍艦・巻物","ドリンク","デザート") and not items:raise ValueError("Empty category "+category)
        for i in items:
            name=i.get("name",""); price=re.fullmatch(r"([0-9,]+)\s*円\s*[(（]\s*税込\s*[)）]",i.get("price",""))
            if not name or not price:raise ValueError("Unreadable product "+str(i))
            value=int(price[1].replace(",",""))
            if not 0<=value<=999999:raise ValueError("Invalid price")
            records.append({"name":name,"cat":CATEGORY_MAP.get(category,category),"price":value,"officialId":i["officialId"]})
    if len(records)<100:raise ValueError("Incomplete menu")
    tier_values=[r["price"] for r in records if r["name"] in ("サーモン","えび","いか","たまご")]
    if not tier_values:raise ValueError("Cannot verify base-price tier")
    tier=collections.Counter(tier_values).most_common(1)[0][0]
    time.sleep(.15)
    return {"store":store,"tier":tier,"rows":records}

def classify(name,source):
    """Keep official category as a filter and add useful subcategories."""
    facets={source}; primary=source
    if source=="軍艦・巻物":
        primary="巻物" if re.search("巻|ロール",name) else "軍艦"
        facets.add(primary)
    elif source=="ドリンク":
        primary="アルコール" if re.search("生ビール|生貯蔵酒|翠|サワー|ハイボール|焼酎|日本酒|ワイン",name) and not re.search("ノンアル|オールフリー",name) else "ソフトドリンク"
        facets.add(primary)
    elif source=="サイド":
        if re.search("ラーメン|うどん|そば",name):primary="ラーメン・うどん"
        elif re.search("味噌汁|赤だし|吸い物|スープ",name):primary="汁物"
        elif re.search("唐揚げ|から揚げ|フライ|ポテト|天ぷら",name):primary="揚げ物"
        facets.add(primary)
    if source=="フェア・限定":
        if re.search("ラーメン|うどん",name):facets.update(("サイド","ラーメン・うどん"))
        if re.search("唐揚げ|フライ|ポテト|天ぷら",name) and "にぎり" not in name:facets.update(("サイド","揚げ物"))
        if re.search("ケーキ|アイス|カタラーナ|ショコラッペ|パフェ|プリン",name):facets.add("デザート")
        if "軍艦" in name:facets.update(("軍艦","軍艦・巻物"))
        if "にぎり" in name:facets.add("にぎり")
    if re.search(r"貫盛り|種盛り|食べ比べ|[0-9]+種\(",name) or (source=="お持ち帰り" and "セット" in name):
        facets.add("盛り合わせ")
    return primary,facets

def key_for(r):
    # Same official item at different stores is one catalog item, with exact price options.
    return r["name"]+"\n"+str(r["officialId"])

def restore_previous(previous):
    catalog={r["id"]:r for r in previous.get("rows",[])}
    patterns=previous.get("patterns",{})
    old={}
    for s in previous.get("stores",[]):
        pattern=patterns.get(s.get("pattern"),[]); rows=[]
        for code,price,source in pattern:
            r=catalog.get(code)
            if not r:raise ValueError("Previous snapshot references missing item")
            rows.append({"name":r["name"],"cat":source,"price":price,"officialId":r["officialId"]})
        old[s["id"]]={"store":{"id":s["id"],"name":s["name"],"pref":s["pref"]},"tier":s["tier"],"rows":rows}
    return old

def build_snapshot(directory, results, previous, failed, skipped):
    previous_rows=previous.get("rows",[])
    prev_exact={(r["name"],str(r.get("officialId",""))):r["id"] for r in previous_rows}
    prev_name=collections.defaultdict(list)
    for r in previous_rows:prev_name[r["name"]].append(r["id"])
    entries={}; names=collections.defaultdict(set)
    for rec in results:
        for r in rec["rows"]:
            key=key_for(r);names[r["name"]].add(key)
            if key not in entries:
                entries[key]={"name":r["name"],"officialId":str(r["officialId"]),"alias":ALIASES.get(r["name"],""),"catCounter":collections.Counter(),"facetSet":set(),"priceCounter":[collections.Counter() for _ in TIERS],"reference":[None for _ in TIERS]}
            e=entries[key];primary,facets=classify(r["name"],r["cat"]);e["catCounter"][primary]+=1;e["facetSet"].update(facets)
            if rec["tier"] in TIERS:
                i=TIERS.index(rec["tier"]);e["priceCounter"][i][r["price"]]+=1
                if rec["store"]["id"]==REFERENCES[i]:e["reference"][i]=r["price"]
    # A v1 item had a name-based ID, not an official ID. Keep it for the
    # variant best matching its old verified reference prices.
    legacy_choice={}
    for old in previous_rows:
        if old.get("officialId") or len(prev_name[old["name"]])!=1:continue
        candidates=names.get(old["name"],set())
        if candidates:
            def match(k):
                e=entries[k]
                return sum(p is not None and p in e["priceCounter"][i] for i,p in enumerate(old["prices"]) if i<len(TIERS)), sum(bool(c) for c in e["priceCounter"][:3]), k
            legacy_choice[old["name"]]=max(candidates,key=match)
    rows=[];ids={};used=set()
    for key,e in sorted(entries.items(),key=lambda pair:(pair[1]["name"],pair[0])):
        old=prev_exact.get((e["name"],e["officialId"]))
        if not old and len(prev_name[e["name"]])==1 and (len(names[e["name"]])==1 or legacy_choice.get(e["name"])==key):old=prev_name[e["name"]][0]
        ident=old if old and old not in used else stable_id(e["name"] if len(names[e["name"]])==1 else key)
        if ident in used:ident=stable_id(key)
        if ident in used:raise ValueError("Catalog ID collision")
        ids[key]=ident;used.add(ident)
        counters=e["priceCounter"]
        prices=[e["reference"][i] if e["reference"][i] is not None else (c.most_common(1)[0][0] if c else None) for i,c in enumerate(counters)]
        rows.append({"id":ident,"name":e["name"],"officialId":e["officialId"],"alias":e["alias"],"cat":e["catCounter"].most_common(1)[0][0],"facets":sorted(e["facetSet"]),"prices":prices,"priceOptions":[sorted(c) for c in counters],"priceCounts":[[[price,n] for price,n in sorted(c.items())] for c in counters]})
    patterns={};stores=[]
    for rec in results:
        records=sorted({(ids[key_for(r)],r["price"],r["cat"]) for r in rec["rows"]})
        sig=hashlib.sha256(json.dumps(records,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()[:20]
        if sig in patterns and patterns[sig]!=records:raise ValueError("Pattern collision")
        patterns[sig]=records
        stores.append({**rec["store"],"tier":rec["tier"],"pattern":sig,"count":len(records),"stale":rec["store"]["id"] in failed})
    counts=[sum(r["prices"][i] is not None for r in rows) for i in range(len(TIERS))]
    if min(counts[:3])<100:raise ValueError("One or more price tiers incomplete")
    old_counts=previous.get("counts",[])
    if len(old_counts)>=3 and any(new<old*.75 for new,old in zip(counts[:3],old_counts[:3])):raise ValueError("Unexpected large catalog drop")
    category_counts=dict(collections.Counter(r["cat"] for r in rows))
    facet_counts=dict(collections.Counter(f for r in rows for f in r["facets"]))
    tier_facets=[dict(collections.Counter(f for r in rows if r["prices"][i] is not None for f in r["facets"])) for i in range(len(TIERS))]
    for i in range(3):
        if not tier_facets[i].get("ドリンク") or not tier_facets[i].get("デザート"):raise ValueError("Empty drink/dessert category in price tier")
    checked=sum(s["id"] not in failed for s in stores)
    old_ids={r["id"]:r for r in previous_rows};new_ids={r["id"]:r for r in rows}
    changes={"added":sum(k not in old_ids for k in new_ids),"removed":sum(k not in new_ids for k in old_ids),"priceChanged":sum(k in old_ids and old_ids[k]["prices"]!=r["prices"][:len(old_ids[k]["prices"])] for k,r in new_ids.items())}
    return {"schema":2,"updatedAt":datetime.datetime.now(ZoneInfo("Asia/Tokyo")).isoformat(timespec="seconds"),"sources":[{"name":"全国店舗別公式メニュー","url":BASE}],"priceTiers":TIERS,"counts":counts,"categoryCounts":category_counts,"facetCounts":facet_counts,"tierFacetCounts":tier_facets,"rows":rows,"stores":stores,"patterns":patterns,"coverage":{"directoryCount":len(directory),"checkedCount":checked,"usedCount":len(stores),"prefectures":len({s["pref"] for s in stores if not s["stale"]}),"failed":failed,"skipped":skipped,"patternCount":len(patterns),"tiers":dict(collections.Counter(str(s["tier"]) for s in stores))},"changes":changes}

PREFS='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split()
def area_lookup(data):
 result={}
 for code, item in data['class20s'].items():
  name=unicodedata.normalize('NFKC',item['name']); city=re.split(r'(?<=[市区町村])(?=\S)',name,1)[0] if not name.endswith(('市','区','町','村')) else name
  # JMA area splits of municipalities include names after the administrative suffix.
  city=re.split(r'\(',city)[0]
  district=unicodedata.normalize('NFKC',data['class15s'][item['parent']]['name'])
  result.setdefault(int(code[:2]),[]).append((name,city,district))
 for p in result:result[p].sort(key=lambda v:-len(v[0]))
 return result

def locate(pref,address,lookup):
 a=unicodedata.normalize('NFKC',address).replace(' ','');p=PREFS[pref-1];a=a.removeprefix(p)
 choices=lookup[pref]
 def found(text):
  for name,city,district in choices:
   if text.startswith(name):return city,district
  for name,city,district in choices:
   if text.startswith(city) and city:return city,district
  return None
 v=found(a)
 if not v and '郡' in a:v=found(a.split('郡',1)[1])
 return v


def enrich_geography(snapshot,directory,previous,offline=False):
    """District labels use JMA forecast subdivisions; match official store addresses."""
    old={s["id"]:s for s in previous.get("stores",[])}
    addresses={s["id"]:s.get("address","") for s in directory}
    lookup={}
    if not offline:
        try:
            lookup=area_lookup(json.loads(request_html("https://www.jma.go.jp/bosai/common/const/area.json")))
        except Exception as e:print("Geographic lookup unavailable: "+str(e),file=sys.stderr)
    for s in snapshot["stores"]:
        prev=old.get(s["id"],{})
        address=addresses.get(s["id"]) or s.get("address") or prev.get("address","")
        match=locate(s["pref"],address,lookup) if address and s["pref"] in lookup else None
        if match:
            city,district=match
        elif prev.get("address")==address and prev.get("city") and prev.get("district"):
            city,district=prev["city"],prev["district"]
        else:
            city,district="市区町村未分類","地区未分類"
            print("Store geography unresolved: "+s["name"],file=sys.stderr)
        s.update(address=address,city=city,district=district)
    return snapshot

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--output",required=True,type=pathlib.Path);parser.add_argument("--previous",type=pathlib.Path);parser.add_argument("--offline-audit",type=pathlib.Path);parser.add_argument("--workers",type=int,default=6)
    args=parser.parse_args();previous=json.loads(args.previous.read_text("utf-8")) if args.previous and args.previous.exists() else {}
    old=restore_previous(previous);failed={};skipped={}
    if args.offline_audit:
        d=json.loads((args.offline_audit/"directory.json").read_text("utf-8"));directory=d["stores"]
        if d["failed"]:raise ValueError("Incomplete directory")
    else:
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(args.workers,6)) as pool:
            directory=[s for group in pool.map(fetch_directory,range(1,48)) for s in group]
    directory=list({s["id"]:s for s in directory}.values())
    if len(directory)<500 or len({s["pref"] for s in directory})!=47:raise ValueError("Incomplete nationwide store directory")
    old_dir_count=previous.get("coverage",{}).get("directoryCount",0)
    if old_dir_count and len(directory)<old_dir_count*.9:raise ValueError("Unexpected directory drop")
    active=[]
    for s in directory:
        if "臨時休業" in s["name"]:skipped[s["id"]]=s["name"]+"：臨時休業"
        else:active.append(s)
    def one(s):
        try:
            if args.offline_audit:
                f=args.offline_audit/("store-"+s["id"]+".json")
                rec=json.loads(f.read_text("utf-8"))
            else:rec=fetch_store(s)
            if s["id"] in old and len(rec["rows"])<len(old[s["id"]]["rows"])*.75:raise ValueError("Unexpected menu-size drop")
            return s,rec,None
        except Exception as e:return s,None,str(e)
    result=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1,min(args.workers,8))) as pool:
        for n,(store,rec,error) in enumerate(pool.map(one,active),1):
            if error:
                failed[store["id"]]=store["name"]+"： "+error
                if store["id"] in old:result.append(old[store["id"]])
            else:result.append(rec)
            if n%50==0 or n==len(active):print(f"Stores {n}/{len(active)}; failed {len(failed)}",file=sys.stderr,flush=True)
    if len(result)<len(active)*.9 or len(failed)>len(active)*.1:raise ValueError("Too many failed stores; retain entire previous snapshot")
    # On first migration do not discard legacy data on any substantial failure.
    if not old and len(failed)>0:raise ValueError("Initial nationwide audit incomplete; retry failed stores before replacing data")
    snapshot=build_snapshot(directory,result,previous,failed,skipped)
    enrich_geography(snapshot,directory,previous,offline=bool(args.offline_audit))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    temp=args.output.with_suffix(args.output.suffix+".tmp")
    temp.write_text(json.dumps(snapshot,ensure_ascii=False,separators=(",",":"))+"\n","utf-8");temp.replace(args.output)
    print(f"{snapshot['updatedAt']}: {len(snapshot['rows'])} unique items; per-tier {snapshot['counts']}; coverage {snapshot['coverage']['checkedCount']}/{len(directory)}; changes {snapshot['changes']}",file=sys.stderr)

if __name__=="__main__":main()
