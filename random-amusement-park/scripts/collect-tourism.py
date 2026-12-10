"""Collect CC0 Wikidata tourism candidates; output for review, never auto-publish."""
import json, urllib.request, urllib.parse, time, pathlib, re
ROOT=pathlib.Path(__file__).resolve().parents[1]
QUERY="""SELECT DISTINCT ?item ?name ?cityName ?prefName ?coord ?kind WHERE {
 VALUES (?class ?kind) { (wd:Q570116 "観光地") (wd:Q33506 "博物館・美術館") (wd:Q23413 "城・史跡") (wd:Q11303 "自然・絶景") (wd:Q22698 "公園・庭園") }
 ?item wdt:P31 ?class; wdt:P17 wd:Q17; wdt:P625 ?coord; wdt:P131 ?city; rdfs:label ?name.
 ?city wdt:P131* ?pref; rdfs:label ?cityName.
 ?pref wdt:P31 wd:Q50337; rdfs:label ?prefName.
 FILTER(LANG(?name)="ja" && LANG(?cityName)="ja" && LANG(?prefName)="ja" && ?city != ?pref)
 FILTER NOT EXISTS { ?item wdt:P576 ?closed }
 FILTER NOT EXISTS { ?item wdt:P31 wd:Q55488 }
}"""
def main():
    url="https://query.wikidata.org/sparql?"+urllib.parse.urlencode({"query":QUERY,"format":"json"})
    req=urllib.request.Request(url,headers={"User-Agent":"OdekakeRandom/1.5 (https://github.com/sthsz7t74m-glitch/apps)","Accept":"application/sparql-results+json"})
    with urllib.request.urlopen(req,timeout=180) as f: data=json.load(f)
    rows={}
    for b in data["results"]["bindings"]:
        v=lambda k:b[k]["value"]
        match=re.fullmatch(r"Point\(([-.0-9]+) ([-.0-9]+)\)",v("coord"))
        if not match: continue
        lng,lat=map(float,match.groups())
        if not (20<=lat<=46 and 122<=lng<=154): continue
        name,city,pref=v("name"),v("cityName"),v("prefName")
        if not name or not city or not pref: continue
        key=(pref,city,name)
        rows.setdefault(key,dict(id=v("item").rsplit("/",1)[-1],name=name,city=city,pref=pref,category=v("kind"),level=0,lat=lat,lng=lng,source=v("item"),status="未確認"))
    output=ROOT/"tourism-candidates.json"
    output.write_text(json.dumps(list(rows.values()),ensure_ascii=False),encoding="utf-8")
    print("Candidates for review:",len(rows))
if __name__=="__main__": main()
