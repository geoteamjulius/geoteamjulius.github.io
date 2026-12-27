"""5 skaitmenų ZIP sritys (D-214): zip-code-territory-map/z5/<ST>.json, tuo pačiu formatu kaip uk-postcode-map/d/*.json.
.odoo-dev/venvgeo/Scripts/python tools/zip5-data.py DATA_DIR MAPSHAPER_XL_JS  (DATA_DIR – vieši „Census“ failai: cb_2020_us_zcta520_500k.zip, zcta_place.txt, zcta_county.txt, cities.csv)
Vienas tinklelis metrais: 48 valstijos – Albers, Aliaska ir Havajai sumažinti ir perkelti į pietvakarius, kaip įprasta JAV žemėlapiuose."""
import collections, csv, json, math, pathlib, re, subprocess, sys
import shapely
from shapely.geometry import Polygon
D, MS = pathlib.Path(sys.argv[1]).resolve(), str(pathlib.Path(sys.argv[2]).resolve()); root = pathlib.Path(__file__).resolve().parents[1]; OUT = root / "zip-code-territory-map/z5"; OUT.mkdir(exist_ok=True); W = D / "z5"; W.mkdir(exist_ok=True)
CODES = dict(zip("01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56".split(), "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split()))
rows = lambda f: csv.DictReader(open(D / f, encoding="utf-8-sig"), delimiter="|")
people = {r["STATE"] + r["PLACE"]: int(r["POPESTIMATE2020"]) for r in csv.DictReader(open(D / "cities.csv", encoding="latin-1")) if r["SUMLEV"] == "162"}
land, county, cname, score, names = (collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter), {}, collections.defaultdict(collections.Counter), {})
for r in rows("zcta_county.txt"):
    z, c = r["GEOID_ZCTA5_20"], r["GEOID_COUNTY_20"]
    if z and c[:2] in CODES: land[z][CODES[c[:2]]] += int(r["AREALAND_PART"]) + 1; county[z][c] += int(r["AREALAND_PART"]) + 1; cname[c] = r["NAMELSAD_COUNTY_20"]
for r in rows("zcta_place.txt"):
    z, p = r["GEOID_ZCTA5_20"], r["GEOID_PLACE_20"]
    if z and p[:2] in CODES: names[p] = r["NAMELSAD_PLACE_20"]; score[z][p] += (people.get(p, 0) or 1) * int(r["AREALAND_PART"]) / max(1, int(r["AREALAND_PLACE_20"]))
BOROUGH = {"36061": "Manhattan", "36085": "Staten Island", "36005": "Bronx", "36047": "Brooklyn", "36081": "Queens"}
def clean(n):
    n = re.sub(r" (metropolitan government|metro government|unified government|consolidated government|urban county|city and borough|city|town|village|borough|municipality|CDP|corporation)$", "", n.replace(" (balance)", "")); n = re.sub(r"( Town| \(.*\))$", "", n)
    return re.sub(r"^(Louisville|Nashville|Lexington|Augusta|Macon|Athens|Cusseta|Georgetown|Statenville|Echols|Butte|Anaconda|Greeley|Hartsville|Lynchburg|Carson|Milton|Princeton)[-/ ].*(County|Davidson|Fayette|Silver Bow|Deer Lodge|Trousdale|Moore).*$", r"\1", n).replace("Urban Honolulu", "Honolulu")
state = {z: c.most_common(1)[0][0] for z, c in land.items()}
def place(z):
    top = county[z].most_common(1)[0][0]
    if top in BOROUGH: return BOROUGH[top]
    return clean(names[score[z].most_common(1)[0][0]]) if score[z] else cname[top]
(W / "st.csv").write_text("z,st\n" + "\n".join(f"{z},{s}" for z, s in sorted(state.items())), encoding="utf-8")
PART = {"US": ("+proj=aea +lat_1=29.5 +lat_2=45.5 +lat_0=37.5 +lon_0=-96 +datum=NAD83 +units=m", 160), "AK": ("+proj=aea +lat_1=55 +lat_2=65 +lat_0=50 +lon_0=-154 +datum=NAD83 +units=m", 500), "HI": ("+proj=aea +lat_1=8 +lat_2=18 +lat_0=13 +lon_0=-157 +datum=NAD83 +units=m", 160)}
MOVE = {"AK": (0.35, -1700000, -2050000), "HI": (1, -1000000, -2250000)}  # mastelis ir kur atsiduria vidurys
def run(k):
    proj, step = PART[k]; q = "st=='%s'" % k if k != "US" else "!!st && st!='AK' && st!='HI'"
    r = subprocess.run(["node", MS, "8gb", "-i", str(D / "cb_2020_us_zcta520_500k.zip"), "-rename-fields", "z=ZCTA5CE20", "-filter-fields", "z", "-join", str(W / "st.csv"), "keys=z,z", "string-fields=z", "-filter", q, "-proj", proj, "-simplify", f"interval={step}", "keep-shapes", "-clean", "gap-fill-area=2km2", "-split", "st", "-o", str(W), "format=topojson", "singles", "quantization=100000", "force"], capture_output=True, text=True)
    if r.returncode or "Error" in r.stderr: sys.exit(r.stderr[-1500:])
if "--draw" in sys.argv or not (W / "TX.json").exists():
    for k in PART: run(k)
total = 0; sizes = {}
for f in sorted(W.glob("??.json")):
    t = json.loads(f.read_text(encoding="utf-8")); st = f.stem; (sx, sy), (tx, ty) = t["transform"]["scale"], t["transform"]["translate"]; arcs, xs, ys = [], [], []
    for a in t["arcs"]:
        x = y = 0; p = []
        for d in a: x += d[0]; y += d[1]; p.append((x * sx + tx, y * sy + ty))
        arcs.append(p); xs += [q[0] for q in p]; ys += [q[1] for q in p]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); k = 960 / max(x1 - x0, y1 - y0); m, mx, my = MOVE.get(st, (1, 0, 0)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    ring = lambda ids: [c for n, i in enumerate(ids) for c in (arcs[~i][::-1] if i < 0 else arcs[i])[1 if n else 0:]]; fs = []
    for g in next(iter(t["objects"].values()))["geometries"]:
        if not g.get("arcs"): continue
        polys = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]; z = g["properties"]["z"]; big = max((shapely.make_valid(Polygon(ring(q[0]), [ring(h) for h in q[1:]])) for q in polys), key=lambda s: s.area); big = max(shapely.get_parts(big), key=lambda s: s.area)
        c = shapely.maximum_inscribed_circle(big, tolerance=100); a = c.coords[0]; fs.append(dict(i=z, n=place(z), k=1, c=[round((a[0] - x0) * k, 2), round((y1 - a[1]) * k, 2), max(0.01, round(c.length / math.hypot(len(z) * 0.3, 0.5) * k, 2))], p=polys, y=county[z].most_common(1)[0][0]))
    fs.sort(key=lambda r: r["i"]); flat = [[round(v) for d in a for v in d] for a in t["arcs"]]
    # metrai = (x - ox) / kk; perkeltoms valstijoms kk ir ox apima mastelį ir poslinkį
    kk = k / m; ox = (0 - x0) * k if m == 1 and not mx else None
    if mx: ox = -(mx - (cx - x0) * m) * kk; oy = (my + (y1 - cy) * m) * kk
    else: oy = y1 * k
    out = dict(key=st, title=st, w=round((x1 - x0) * k), h=round((y1 - y0) * k), s=[sx * k, -sy * k], t=[(tx - x0) * k, (y1 - ty) * k], fit=[kk, ox, oy], arcs=flat, f=fs, st=[], counties={c: cname[c] for c in sorted({r["y"] for r in fs})})
    (OUT / f"{st}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"); total += len(fs); sizes[st] = (OUT / f"{st}.json").stat().st_size // 1024
print(total, "ZIP,", len(sizes), "valstijų,", sum(sizes.values()) // 1024, "MB; didžiausios KB:", sorted(sizes.items(), key=lambda q: -q[1])[:8]); print([s for s in CODES.values() if s not in sizes])
