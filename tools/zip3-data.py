"""Data files of /3-digit-zip-code-map/. Usage: py tools/zip3-data.py DATA_DIR MAPSHAPER_XL_JS (DATA_DIR as in odoo-sales-map/tools/zip_map/build.py, after it has run).
Then: node tools/zip3-pages.mjs"""
import collections, csv, json, pathlib, subprocess, sys
from geojson_tvarka import tidy  # shapely 2.1+

root = pathlib.Path(__file__).resolve().parents[1]; out = root / "3-digit-zip-code-map"; D = pathlib.Path(sys.argv[1]).resolve()
m = json.loads((root / "sales-region-map-demo" / "uszip.json").read_text(encoding="utf-8")); st = {r["i"] for r in m["st"]}
ROWS = list(csv.DictReader(open(D / "zcta_county.txt", encoding="utf-8-sig"), delimiter="|"))
FIPS = dict(zip("01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56".split(),
                "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split()))
codes, land = collections.defaultdict(set), collections.defaultdict(collections.Counter)
for r in ROWS:
    z = r["GEOID_ZCTA5_20"]
    if z and r["GEOID_COUNTY_20"][:2] in FIPS:
        codes[z[:3]].add(z); land[z[:3]][FIPS[r["GEOID_COUNTY_20"][:2]]] += int(r["AREALAND_PART"])
for r in m["f"]:
    total = sum(land[r["i"]].values())
    # States with at least one percent of the land: slivers come from boundary lines that do not match exactly.
    r["ss"] = [s for s, a in land[r["i"]].most_common() if a >= total * 0.01] or [r["s"]]
    r["k"] = len(codes[r["i"]])
    assert r["ss"][0] == r["s"] and r["k"], r["i"]
m["title"] = "US 3-digit ZIP code areas"
(out / "zip3.json").write_text(json.dumps(m, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
info = {r["i"]: r for r in m["f"]}
subprocess.run(["node", sys.argv[2], "8gb", "-i", str(D / "zip3_raw.json"), "-simplify", "interval=1200", "keep-shapes", "-clean", "-o", str(D / "zip3_ll.json"), "format=geojson", "precision=0.001", "force"], check=True, capture_output=True)
g = json.loads((D / "zip3_ll.json").read_text(encoding="utf-8")); fs = []
for f in g["features"]:
    r = info.get(f["properties"]["i"])
    if r and f["geometry"]:
        q = f["geometry"]
        if q["type"] == "MultiPolygon": # 967 also has the ZIP code of American Samoa, far south of Hawaii
            q["coordinates"] = [p for p in q["coordinates"] if p[0][0][1] > 0]
        fs.append(dict(type="Feature", id=r["i"], properties=dict(zip3=r["i"], place=r["n"][4:], state=r["s"], states=" ".join(r["ss"])), geometry=tidy(f["geometry"])))
fs.sort(key=lambda f: f["id"]); assert [f["id"] for f in fs] == sorted(info), len(fs)
(out / "us-3-digit-zip-codes.geojson").write_text(json.dumps(dict(type="FeatureCollection", features=fs), ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
with open(out / "us-3-digit-zip-codes.csv", "w", encoding="utf-8-sig", newline="") as h:
    w = csv.writer(h); w.writerow(["zip3", "main_place", "main_state", "states", "five_digit_areas"])
    w.writerows([r["i"], r["n"][4:].rsplit(", ", 1)[0], r["s"], " ".join(r["ss"]), r["k"]] for r in m["f"])
print(len(fs), "areas;", sum(len(r["ss"]) > 1 for r in m["f"]), "in more than one state;", sum(r["k"] for r in m["f"]), "five-digit;", [f"{p.name} {p.stat().st_size // 1024} KB" for p in out.iterdir()])
