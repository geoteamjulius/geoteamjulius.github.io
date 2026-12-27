"""Miestai /zip-code-territory-map/ žemėlapiui: py tools/zip-territory-data.py ne_10m_populated_places_simple.zip (iš eksperimento .odoo-dev/venvgeo aplinkos).
„Natural Earth“ (viešasis domenas) → places.json {cities, towns: [vardas, x, y]} dešimtimis to paties tinklelio vienetų kaip zip.js FIT. Projekcija nustatoma iš jau turimų ribų: ilguma ir platuma – us-3-digit-zip-codes.geojson, žemėlapio vieta – zip3.json."""
import json, math, pathlib, sys
import numpy as np, shapefile, shapely
from shapely.geometry import shape, Polygon
root = pathlib.Path(__file__).resolve().parents[1]; Z = root / "3-digit-zip-code-map"; m = json.loads((Z / "zip3.json").read_text(encoding="utf-8")); g = json.loads((Z / "us-3-digit-zip-codes.geojson").read_text(encoding="utf-8"))
UNIT = 5000  # vienas žemėlapio vienetas – apie 5 km; zip.js FIT turi tą patį
arcs = []
for a in m["arcs"]:
    x = y = 0; p = []
    for i in range(0, len(a), 2): x += a[i]; y += a[i + 1]; p.append((x * m["s"][0] + m["t"][0], y * m["s"][1] + m["t"][1]))
    arcs.append(p)
def ring(ids):
    p = []
    for i in ids: q = arcs[~i][::-1] if i < 0 else arcs[i]; p += q[1:] if p else q
    return p
flat = {r["i"]: shapely.union_all([shapely.make_valid(Polygon(ring(q[0]))) for q in r["p"]]) for r in m["f"]}; state = {r["i"]: r["s"] for r in m["f"]}; geo = {f["id"]: shape(f["geometry"]) for f in g["features"]}
def albers(lon, lat, l0, f0, f1, f2):
    r = math.radians; f0, f1, f2 = r(f0), r(f1), r(f2); n = (math.sin(f1) + math.sin(f2)) / 2; C = math.cos(f1) ** 2 + 2 * n * math.sin(f1); q = lambda f: math.sqrt(C - 2 * n * math.sin(f)) / n; t = n * r((lon - l0 + 180) % 360 - 180)
    return q(r(lat)) * math.sin(t), q(f0) - q(r(lat)) * math.cos(t)
PART = {"AK": (-147, 65, 55, 70), "HI": (-156.9, 20.9, 19, 24)}; MAIN = (-96, 37.5, 29.5, 45.5); fit = {}
for k in ("AK", "HI", "US"):
    ids = [i for i in flat if (state[i] if state[i] in PART else "US") == k and (k != "US" or state[i] in state.values()) and geo[i].geom_type == "Polygon"] or [i for i in flat if state[i] == k]; P = PART.get(k, MAIN); A, B = [], []
    for i in ids:
        if k == "US" and flat[i].area < 2: continue
        a = np.array([albers(*c, *P) for c in shapely.get_coordinates(geo[i])]); b = flat[i].bounds; A += [(a[:, 0].min(), a[:, 1].min()), (a[:, 0].max(), a[:, 1].max())]; B += [(b[0], b[3]), (b[2], b[1])]
    A, B = np.array(A), np.array(B); X = np.linalg.lstsq(np.column_stack([A[:, 0], np.ones(len(A))]), B[:, 0], rcond=None)[0]; Y = np.linalg.lstsq(np.column_stack([A[:, 1], np.ones(len(A))]), B[:, 1], rcond=None)[0]
    err = np.hypot(A[:, 0] * X[0] + X[1] - B[:, 0], A[:, 1] * Y[0] + Y[1] - B[:, 1]); fit[k] = (X, Y); print(k, len(ids), "nuokrypis žemėlapio vienetais: mediana %.2f, 95%% %.2f" % (np.median(err), np.percentile(err, 95)))
tree = shapely.STRtree(list(flat.values())); keys = list(flat); out = []; off = 0
for x in shapefile.Reader(sys.argv[1]).iterShapeRecords():
    r = x.record
    if r["adm0_a3"] != "USA": continue
    st = {"Alaska": "AK", "Hawaii": "HI"}.get(r["adm1name"], "US"); X, Y = fit[st]; a = albers(r["longitude"], r["latitude"], *PART.get(st, MAIN)); px, py = a[0] * X[0] + X[1], a[1] * Y[0] + Y[1]
    if not any(flat[keys[i]].distance(shapely.Point(px, py)) < 1.5 for i in tree.query(shapely.Point(px, py).buffer(1.5))): off += 1; continue
    out.append((r["pop_max"], "Washington, DC" if r["name"].startswith("Washington, ") else r["name"].strip(), px, py, st))
out.sort(key=lambda q: -q[0]); big = sum(q[0] >= 900000 for q in out)
(root / "zip-code-territory-map/places.json").write_text(json.dumps({"cities": big, "towns": [[n, round(x * UNIT / 10), round((m["h"] - y) * UNIT / 10)] + ([s] if s != "US" else []) for _, n, x, y, s in out]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"); print(len(out), "miestų,", big, "didelių, ne žemėlapyje", off)
# Patikra: žinomi miestai turi patekti į savo ZIP3 sritį.
at = {n: (x, y) for _, n, x, y, _ in out}
for n, z in {"Boston": "021", "Denver": "802", "Seattle": "981", "Miami": "331", "Dallas": "752", "Chicago": "606", "Phoenix": "850", "Honolulu": "968", "Anchorage": "995", "Fairbanks": "997", "Juneau": "998", "Hilo": "967", "Portland": "972", "Minneapolis": "554"}.items():
    d = flat[z].distance(shapely.Point(at[n])) if n in at and z in flat else None; print(n, z, "–" if d is None else round(d, 2), end="; ")
print()
