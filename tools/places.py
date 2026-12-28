"""Named places for the game, from Overture places (open licence) and OpenStreetMap names: game/data/pois.json, and the landmark list in places.json."""
import json, math, re, collections, os, unicodedata
import pyarrow.parquet as pq
from shapely import wkb
LON0, LAT0 = 44.0092, 36.1912; KX, KY = math.cos(math.radians(LAT0)) * 111320, 110950; OUT = "game/data"
rows = lambda n, c: (lambda t: t.select([x for x in c if x in t.column_names]).to_pylist())(pq.read_table(f"data/{n}.parquet"))
def norm(s): return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s).replace("ه\u200c", "ە").replace("ك", "ک").replace("ي", "ی").replace("ى", "ی").replace("ھ", "ه").replace("\u200c", "").replace("\u200f", "").replace("\u200e", "").replace("ـ", "")).strip(" -|/.,،:_*")
AR, LAT = re.compile(r"[\u0600-\u06ff]"), re.compile(r"[A-Za-zÀ-ž]"); KU = re.compile(r"[ەێۆڕڵڤگچپژ]")
def tidy(s):  # for showing: Kurdish letters made uniform, Arabic left as written
    s = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069]", "", unicodedata.normalize("NFC", s).replace("ه\u200c", "ە")).replace("ـ", "")
    if KU.search(s): s = norm(s)
    return re.sub(r"\s+", " ", s).strip(" -|/.,،:_*")
CAPS = lambda s: " ".join(w[0].upper() + w[1:] if w[:1].islower() and w not in ("of", "the", "and", "for", "in", "at", "by", "al", "de", "la") else w for w in s.split())
def split(s):
    """one messy name -> (english, kurdish or arabic)"""
    s = tidy(re.sub(r"[\U0001F000-\U0001FFFF\u2600-\u27bf™®©]", "", s)); s = re.sub(r"\(\s*\)", "", s); ar = " ".join(re.findall(r"[\u0600-\u06ff][\u0600-\u06ff\u200c\s\d٠-٩\-()]*", s)); la = re.sub(r"[\u0600-\u06ff\u200c]+", " ", s)
    la = tidy(la) if LAT.search(la) else ""; ar = tidy(ar); la = re.sub(r"^[\s\-|/_.,()]+|[\s\-|/_.,(]+$", "", la); la = re.sub(r"\s*[|/]\s*$|\(\s*\)", "", la).strip()
    if la.isupper() and len(la) > 5: la = " ".join(w if len(w) < 4 and w not in ("THE", "AND", "OF") else w.capitalize() for w in la.split())
    return CAPS(re.sub(r"\s+", " ", la)), ar
BAD = re.compile(r"checkpoint|checking|military|army|troop|base\b|barrack|security|asayish|intelligence|prison|guard|observation|نقطة|سيطرة|قاعدة|پێشمەرگە.*(سوپا|لیوا)|زێرەڤانی|ئاسایش|پاسەوان|دیل|warehouse|makeup|make up|for sale|للبيع|visa serv|tennis|printing|پەراوگە|cafeteria|observ|canteen|toilet|دەستشۆر|صرافة|exchange|office \(|real ?estate|for training|ex-|former|closed|istanbul|İstanbul|bar\b|pub\b|club house|casino|shisha|hookah|alcohol|wine|liquor|massage|dr\.?\s|د\.|دکتۆر|د\s", re.I)
HOME = re.compile(r"^(ماڵ|مالی|مالى|بیت|منزل|house|home|my |malî)\b|ماڵی ", re.I)
CAT = {  # source category -> (kind, rank): 1 = known across the city, 2 = known in its quarter, 3 = a shop or a place to eat
 "shopping_mall":("mall",1),"college_university":("study",2),"hospital":("health",2),"hotel":("hotel",2),"park":("park",2),"government_office":("civic",2),"embassy":("civic",2),"christian_place_of_worship":("church",2),"muslim_place_of_worship":("mosque",2),
 "library":("study",2),"movie_theater":("fun",2),"museum":("fun",1),"stadium_arena":("fun",1),"amusement_attraction":("fun",2),"arts_and_entertainment":("fun",3),"sport_or_fitness_facility":("fun",3),"bank_or_credit_union":("civic",3),"high_school":("study",3),"historic_site":("homes",2),
 "restaurant":("food",3),"casual_eatery":("food",3),"fast_food_restaurant":("food",3),"cafe":("cafe",3),"coffee_shop":("cafe",3),"gas_station":("fuel",3),"food_and_beverage_store":("shop",3),"electronics_store":("shop",3),"auto_dealer":("shop",3),"fashion_and_apparel_store":("shop",3),"books_music_and_video_store":("shop",3),"warehouse_club_store":("shop",3),"sporting_goods_store":("shop",3)}
raw = rows("place", ["names", "basic_category", "confidence", "geometry", "operating_status"]); at = collections.Counter(); out = []
for p in raw: g = wkb.loads(p["geometry"]); p["g"] = (g.x, g.y); at[(round(g.x, 4), round(g.y, 4))] += 1
GEN = re.compile(r"^(mosque|park|school|hospital|hotel|garage|cemetery|gr?a?veyard|mall|bazaar|restaurant|cafe|college library|garden|court|bank|tower|courtyard|football field|parking|مزگەوت|پارک|باخچە|قوتابخانە|نەخۆشخانە|گۆڕستان|گۆرستان|بازاڕ|بانک|گەراج|گەراجی پاس|گەراجی حکومی|باخچەی زانکۆ|بانکی زانکۆ|یاریگا|تەلاری یاریگا|میوانخانە|هۆتێل|فندق|مطعم|مسجد|جامع|مستشفى|أربيل|اربيل|arbil \(iraq\)|erbil|stadium|kani stadium|یاریگای 11 یاریزانی|باڵەخانە)$", re.I)
def add(en, ku, lon, lat, kind, rank, q):
    if not (en or ku) or len(en or ku) < 3 or len(en) > 46 or len(ku) > 46 or BAD.search(en) or BAD.search(ku) or HOME.search(en or ku) or GEN.match(en or ku) or (ku and GEN.match(ku) and not en) or len(re.findall(r"\d", en + ku)) > 6 or re.fullmatch(r"[\W\d]+", en or ku): return
    out.append(dict(en=en, ku=ku, x=round((lon - LON0) * KX, 1), z=round(-(lat - LAT0) * KY, 1), k=kind, r=rank, q=q))
for p in raw:
    c = p["basic_category"]; q = p["confidence"]
    if c not in CAT or p.get("operating_status") in ("permanently_closed", "temporarily_closed") or at[(round(p["g"][0], 4), round(p["g"][1], 4))] > 6: continue
    k, r = CAT[c]; n = p["names"]["primary"]; en, ku = split(n)
    if q < (.62 if r < 3 else .80 if k in ("food", "cafe", "fuel") else .88): continue
    if k == "health" and not re.search(r"hospital|نەخۆشخانە|مستشف|medical (city|cent)", n, re.I): continue
    if k == "park" and not re.search(r"park|پارک|garden|باخچە|حديقة|منتزه", n, re.I): continue
    if k == "homes" and not re.search(r"tower|city|village|towers|تاوەر|ستی|شاری|گوند|villa|avenue|view|قرية", n, re.I): continue
    if k == "study" and r == 2 and not re.search(r"universit|زانکۆ|جامعة|college|polytechnic|librar", n, re.I): r = 3
    if k == "study" and re.search(r"department|college of|course|سەنتەری زمان", n, re.I): continue
    if k == "mall" and not re.search(r"\bmall|bazaar|bazar|avenue|downtown|cent(er|re)|مۆڵ|مول|بازاڕ|بازار", n, re.I): continue
    if k == "civic" and r == 2 and not re.search(r"ministry|وەزارەت|وزارة|directorate|council of ministers|parliament|passport|civil def|court\b|consul(ate|ar office)", n, re.I): continue
    if k == "hotel" and (q < .9 or not en): r = 3
    if k == "study" and r == 3 and not re.search(r"school|institut|academy|قوتابخانە|پەیمانگ|مدرس|ثانوي|معهد|خوێندن|college|زانکۆ|universit", n, re.I): continue
    add(en, ku, *p["g"], k, r, q)
OSM = [(r"مزگەوت|مزگەفت|\bmosque|جامع", "mosque", 2), (r"کەنیسە|کڵێسا|كنيس|کنیس|\bchurch|cathedral", "church", 2), (r"نەخۆشخانە|مستشف|\bhospital", "health", 2), (r"زانکۆ|universit|جامعة", "study", 2), (r"قوتابخانە|\bschool|مدرسة|پەیمانگ|institute|college", "study", 3), (r"مۆڵ\b|\bmall\b|مول\b", "mall", 2), (r"میوانخانە|هۆتێل|ئوتێل|\bhotel|فندق", "hotel", 2), (r"وەزارەت|ministry|پارێزگای|governorate|شارەوانی|municipal|consulate|کونسوڵ|کونسڵ|بەڕێوەبەرایەتی|directorate|دادگا|court", "civic", 2), (r"پارک|\bpark\b|باخچە|garden", "park", 2), (r"مۆزەخانە|museum", "fun", 1), (r"یاریگا|stadium|مەلەوانگە|سینەما|cinema", "fun", 2), (r"بازاڕ|bazaar|bazar|سوق", "mall", 2), (r"تاوەر|\btowers?\b|باڵەخانە", "homes", 2), (r"بەنزینخانە|petrol|fuel|محطة وقود", "fuel", 3), (r"گەراج|terminal|تێرمیناڵ|تێرمینال", "bus", 2), (r"دەروازەی|\bgate\b|گەرماو|hammam|visitor cent|cultural cent|سەنتەری ڕۆشنبیری|music archive|antiques", "fun", 1), (r"گۆڕستان|گۆرستان|cemetery|مقبرة", "grave", 3), (r"کتێبخانە|library", "study", 2), (r"بانک|\bbank\b|مصرف", "civic", 3)]
for n in ("building", "land_use", "infrastructure"):
    for p in rows(n, ["names", "class", "subtype", "geometry"]):
        N = p["names"]
        if not N or not N.get("primary") or p.get("class") in ("viewpoint", "artwork", "atm", "parking", "bus_stop", "power_line", "substation", "wall", "house", "bridge", "taxiway"): continue
        C = {k: tidy(v) for k, v in (N.get("common") or [])}; en0, ar0 = split(N["primary"]); en = split(C.get("en", ""))[0] or en0; ku = next((C[k] for k in ("ckb", "ku", "sdh") if k in C and AR.search(C[k])), "") or ar0; full = " ".join([en, ku, N["primary"]]); hit = next(((k, r) for rx, k, r in OSM if re.search(rx, full, re.I)), None)
        if not hit: continue
        c = wkb.loads(p["geometry"]).centroid; add(en, ku, c.x, c.y, hit[0], hit[1], 1.5 + (.2 if en and ku else 0))
# towers A, B, C of one project share one name
for o in out:
    if o["k"] == "homes":
        e = re.sub(r"\s+(\([A-Z0-9]+\)|[A-H]|\d|Sales Center|Project)$", "", re.sub(r"\s*\(R1\) Building$", "", o["en"]))
        if e != o["en"]: o["en"] = e + ("s" if e.lower().endswith("tower") else ""); o["ku"] = o["ku"].rsplit(" ", 1)[0] if o["ku"] and re.search(r"(ئەی|بی|سی|دی|[٠-٩]|\(R1\)|\d)$", o["ku"]) else o["ku"]
m2 = lambda lon, lat: (round((lon - LON0) * KX, 1), round(-(lat - LAT0) * KY, 1))
exec(open("tools/landmarks.py").read())  # LM (the first thirty, in order) and MORE
land = [dict(en=e, ku=k, x=m2(a, b)[0], z=m2(a, b)[1]) for e, k, a, b in LM] + [dict(en=q[0], ku=q[1], x=(m2(*q[2:]) if abs(q[2] - 44) < 1 and abs(q[3] - 36) < 1 else q[2:])[0], z=(m2(*q[2:]) if abs(q[2] - 44) < 1 and abs(q[3] - 36) < 1 else q[2:])[1]) for q in MORE]
D = {p["en"].lower(): p["ku"] for p in json.load(open(f"{OUT}/places.json")) if p["t"] == "district" and p["en"] and p["ku"]}
for l in land:
    if not l["ku"] and l["en"].lower() in D: l["ku"] = D[l["en"].lower()]; print("Kurdish name from the district list:", l["en"], l["ku"])
key = lambda s: re.sub(r"\b(the|hotel|erbil|hawler|hewler|irbil|arbil|hospital|private|restaurant|and|spa|mall|park|cafe|coffee|branch|company|international|university|mosque|church|city|towers?|teaching|general)\b|[^a-z0-9\u0600-\u06ff]|هەولێر|اربيل|أربيل|فندق|مستشفى|مطعم|نەخۆشخانەی|مزگەوتی|زانکۆی|پارکی|میوانخانەی|كنيسة|کەنیسەی|باڵەخانەی|تەلارەکانی", "", s.lower())
like = lambda a, A: a and A and (a == A or (len(a) > 4 and len(A) > 4 and (a in A or A in a)))
def onland(o):
    a, b = key(o["en"]), key(o["ku"])
    for l in land:
        d = math.hypot(l["x"] - o["x"], l["z"] - o["z"])
        if d < 45 and l["en"] not in ("Hawler Citadel",) and o["k"] not in ("food", "cafe", "shop", "civic"): return True
        if o["q"] < 1.5 and o["k"] in ("hotel", "health", "mall", "study") and a and a == key(l["en"]): return True  # the same place pinned somewhere else
        if d < 260 and o["k"] == "health" and "Hospital" in l["en"]: return True
        if d < 1400 and (like(a, key(l["en"])) or like(b, key(l["ku"]))) and (d < 420 or a == key(l["en"])) and o["k"] not in ("food", "cafe", "shop"): return True
    return any(re.search(x, o["en"] + "|" + o["ku"], re.I) for x in DROP)
FIX = {"“": "", "”": "", "11y Azar": "11 Azar", "Psychiaric": "Psychiatric", "Ploytechnic": "Polytechnic", "Ministery": "Ministry", "Cementery": "Cemetery", "Newrozhospital": "Newroz Hospital", "Dinasour": "Dinosaur", "Plastic Art": "Fine Arts", "Industrial & Trade": "Trade and Industry", " Int. ": " International ", "Church/Erbil": "Church Erbil"}
for o in out:
    for a, b in FIX.items(): o["en"] = o["en"].replace(a, b)
    o["en"] = o["en"].strip(" ;\"")

    if o["k"] == "park" and re.search(r"منداڵان|ساوایان|kindergarten", o["ku"] + o["en"], re.I): o["k"], o["r"] = "study", 3
out = [o for o in out if not onland(o)]
out.sort(key=lambda o: -(o["q"] + (.3 if o["en"] and o["ku"] else 0))); once = set(); keep = []; grid = collections.defaultdict(list)
for o in out:
    cx, cz = int(o["x"] // 500), int(o["z"] // 500); near = [m for i in (-1, 0, 1) for j in (-1, 0, 1) for m in grid[(cx + i, cz + j)]]; dup = False; a, b = key(o["en"]), key(o["ku"])
    for m in near:
        d = math.hypot(m["x"] - o["x"], m["z"] - o["z"]); A, B = m["_"]
        if (d < 480 and (like(a, A) or like(b, B))) or d < 9 or (m["k"] == o["k"] and d < dict(mosque=90, church=90, park=90, health=150, study=60, mall=90, civic=30, homes=50).get(o["k"], 25)): dup = True; break
    nm = (o["en"] or o["ku"]).lower()
    if dup or (o["k"], nm) in once and o["k"] in ("hotel", "health", "mall", "study", "homes", "civic"): continue
    once.add((o["k"], nm))
    o["_"] = (a, b); keep.append(o); grid[(cx, cz)].append(o)
# roof height under each name
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
polys, hs = [], []
for f in os.listdir(f"{OUT}/b"):
    if not f.endswith(".csv"): continue
    tx, ty = map(int, f[:-4].split("_"))
    for row in open(f"{OUT}/b/{f}").read().split("\n")[1:]:
        if not row: continue
        _, h, q = row.split(",", 2); q = list(map(int, q.split())); x = y = 0; P = []
        for i in range(0, len(q), 2): x += q[i]; y += q[i + 1]; P.append((tx * 2000 + x / 10, -(ty * 2000 + y / 10)))
        if len(P) > 2: polys.append(Polygon(P)); hs.append(int(h) / 10)
T = STRtree(polys)
def roof(o):
    p = Point(o["x"], o["z"]); best = 0
    for i in T.query(p.buffer(14)):
        if polys[i].distance(p) < 14: best = max(best, hs[i] if polys[i].contains(p) else hs[i] * .999)
    return round(30 + (best - 30) * .5 if best > 30 else best, 1)
K = ["mosque", "church", "health", "study", "mall", "hotel", "civic", "park", "fun", "homes", "fuel", "bus", "grave", "food", "cafe", "shop"]
keep.sort(key=lambda o: (o["r"], -o["q"])); rows_ = [[K.index(o["k"]), o["r"], round(o["x"]), round(o["z"]), round(roof(o)), o["en"], o["ku"]] for o in keep if -13000 < o["x"] < 13200 and -12800 < o["z"] < 13100]
open(f"{OUT}/pois.json", "w").write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows_) + "\n]")
pl = [p for p in json.load(open(f"{OUT}/places.json")) if p["t"] != "landmark"] + [dict(t="landmark", x=l["x"], y=-l["z"], en=l["en"], ku=l["ku"], h=roof(l)) for l in land]
open(f"{OUT}/places.json", "w").write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in pl) + "\n]")
man = json.load(open(f"{OUT}/manifest.json")); man["sizes"] = {f: os.path.getsize(f"{OUT}/{f}") for f in ("roads.csv", "names.json", "areas.csv", "places.json", "pois.json", "paths.csv") if os.path.exists(f"{OUT}/{f}")}; json.dump(man, open(f"{OUT}/manifest.json", "w"), separators=(",", ":"))
print(len(land), "landmarks,", len(rows_), "places", collections.Counter((K[r[0]], r[1]) for r in rows_).most_common()); print(man["sizes"])
