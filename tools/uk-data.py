"""Data of /uk-postcode-map/ and /london-postcode-map/: postcode areas and districts.
Usage: python tools/uk-data.py codepo_gb.zip opname.zip ne_10m_admin_1.zip gbzip.json WORK_DIR     (numpy, scipy, shapely 2.1+, pyproj, pyshp)
Postcodes: OS Code-Point Open, place names: OS Open Names (Open Government Licence). Coast and Northern Ireland: Natural Earth.
gbzip.json is the map of areas made by odoo-sales-map/tools/uk_map/build.py. Every place belongs to the district of the nearest postcode;
one postcode in fifty is left out and kept in WORK_DIR/hold.json for tools/uk-test.mjs."""
import collections, csv, io, json, pathlib, re, sys, time, zipfile
import numpy as np, shapefile, shapely
from shapely import affinity
from shapely.geometry import shape, Polygon
from scipy.spatial import Voronoi, cKDTree
from pyproj import Transformer
from geojson_tvarka import tidy

CODE, NAMES, NE, AREAS, WORK = sys.argv[1:4] + sys.argv[4:6]
ROOT = pathlib.Path(__file__).resolve().parents[1]; UK = ROOT / "uk-postcode-map"; LON = ROOT / "london-postcode-map"; WORK = pathlib.Path(WORK); WORK.mkdir(exist_ok=True)
LONDON = "E EC N NW SE SW W WC HA UB TW KT SM CR BR DA RM IG EN".split()
start = time.time()
def say(*a): print(f"{time.time() - start:5.0f} s", *a, flush=True)
def save(p, d): p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
# "EC1A 1BB", "E1W 2AA": the districts EC1 and E1, without the letter that central London adds.
def district(code): return re.match(r"[A-Z]+\d+", code.replace(" ", "")[:-3]).group(0)

z = zipfile.ZipFile(CODE); xy, codes = [], []
for n in z.namelist():
    if n.startswith("Data/CSV/") and n.endswith(".csv"):
        for r in csv.reader(io.TextIOWrapper(z.open(n), "utf-8")):
            if r[1] != "90" and int(r[2]):
                xy.append((int(r[2]), int(r[3]))); codes.append(r[0])
rng = np.random.default_rng(11); xy = np.array(xy, float); dis = np.array([district(c) for c in codes]); names, ids = np.unique(dis, return_inverse=True)
held = rng.random(len(xy)) < 0.02; P, A = xy[~held], ids[~held]; count = collections.Counter(dis.tolist())
say(len(xy), "postcodes,", len(names), "districts")
near, nb = cKDTree(P + rng.random(P.shape) * 0.01).query(P, k=9, workers=4); ok = ((A[nb] == A[:, None]).sum(1) >= 3) | (near[:, 4] > 1000);  # in thinly settled places every postcode counts
P, A = P[ok], A[ok]
# Codes of one company or one sorting office have postcodes at one or two spots only: they are not a district on a map.
spots = collections.Counter(np.unique(np.column_stack([A, P // 100]).astype(np.int64), axis=0)[:, 0].tolist())
small = {i for i in range(len(names)) if spots[i] < 4}; rest = cKDTree(P[~np.isin(A, list(small))])
small = {i for i in small if names[i] != "TR23" and not (A == i).any() or np.median(rest.query(P[A == i])[0]) < 1500}  # but small islands and glens are real districts
keep = ~np.isin(A, list(small)); P, A = P[keep], A[keep]
say("not drawn:", len(small), " ".join(sorted(names[i] for i in small)))

s0 = shapefile.Reader(NE + "/ne_10m_admin_1_states_provinces.shp"); T = Transformer.from_crs(4326, 27700, always_xy=True)
g = [(r.record["geonunit"], shape(r.shape.__geo_interface__)) for r in s0.iterShapeRecords(fields=["geonunit", "adm0_a3"]) if r.record["adm0_a3"] == "GBR"]
def grid(s): return shapely.make_valid(shapely.transform(s, lambda c: np.column_stack(T.transform(c[:, 0], c[:, 1]))))
ni = shapely.union_all([grid(q) for n, q in g if n == "Northern Ireland"]); gb = shapely.union_all([grid(q) for n, q in g if n != "Northern Ireland"]).difference(ni.buffer(50))
land = shapely.get_parts(gb); gb = shapely.union_all(land[np.unique(shapely.STRtree(land).query_nearest(shapely.points(P[::3]), max_distance=1500, all_matches=False)[1])])

_, k = np.unique(np.column_stack([A, np.floor(P / 250)]).astype(np.int64), axis=0, return_index=True)
p, i = P[k] + rng.random((len(k), 2)), A[k]; far = 3e6; v = Voronoi(np.vstack([p, [[-far, -far], [far, -far], [-far, far], [far, far]]]))
reg = [v.regions[v.point_region[j]] for j in range(len(i))]; at = np.repeat(np.arange(len(reg)), [len(q) + 1 for q in reg])
cell = shapely.polygons(shapely.linearrings(v.vertices[np.concatenate([q + q[:1] for q in reg])], indices=at)); say(len(i), "cells")
order = np.argsort(i, kind="stable"); cut = np.flatnonzero(np.diff(i[order])) + 1
D = {names[i[q[0]]]: shapely.coverage_union_all(cell[q]) for q in np.split(order, cut)}
shapely.prepare(gb)
D = {a: (u if gb.contains_properly(u) else shapely.intersection(u, gb)) for a, u in D.items()}; D = {a: u for a, u in D.items() if not u.is_empty}
say(len(D), "districts drawn")

# Places in each district: cities and towns by their area on the ground, then all other places by area times the district's postcodes nearest to them.
# The kinds below a town say little about size: with suburbs before villages TN12 had "Knowles Hill, Isle of Wight" and not Staplehurst and Marden.
KIND = {"City": 2, "Town": 1}; found = {}
place, borough = collections.defaultdict(dict), collections.defaultdict(collections.Counter); zn = zipfile.ZipFile(NAMES)
for n in zn.namelist():
    if n.startswith("Data/") and n.endswith(".csv"):
        for r in csv.reader(io.TextIOWrapper(zn.open(n), "utf-8-sig")):
            if r[6] == "populatedPlace" and r[16]:
                d = re.match(r"[A-Z]+\d+", r[16]).group(0); name = r[4] if r[5] == "eng" and r[4] else r[2]
                size = (int(r[14]) - int(r[12])) * (int(r[15]) - int(r[13])) if r[12] else 0
                found[r[0]] = (d, name, KIND.get(r[7], 0), size, float(r[8]), float(r[9])); borough[d][r[21] or r[24]] += 1
found = list(found.values()); at_place = cKDTree([f[4:] for f in found]).query(xy, workers=4)[1]; of = np.array([f[0] for f in found])
own = np.bincount(at_place[of[at_place] == dis], minlength=len(found))
for (d, name, kind, size, *_), n in zip(found, own.tolist()): place[d][name] = max(place[d].get(name, (0, 0)), (kind, size if kind else size * (n + 1)))
MORE = {k: v.split(", ") for k, v in {"E20": "Queen Elizabeth Olympic Park", "EC3": "Monument, Tower Hill, Aldgate", "EC4": "St Paul's, Blackfriars, Fleet Street", "TW4": "Hounslow Heath", "UB4": "Hayes", "UB11": "Stockley Park", "DA6": "Bexleyheath", "DA18": "Erith Marshes",
        "B3": "Birmingham city centre", "B4": "Birmingham city centre", "B40": "National Exhibition Centre", "HU2": "Hull city centre", "IP32": "Bury St Edmunds", "L1": "Liverpool city centre", "L2": "Liverpool city centre", "LS3": "Leeds", "M3": "Manchester city centre", "M4": "Ancoats", "M90": "Manchester Airport", "NE35": "Boldon Colliery", "PH30": "Corrour", "SR1": "Sunderland city centre"}.items()}
def towns(d, n=3): return [a.replace("City of Westminster", "Westminster") for a, _ in sorted(place[d].items(), key=lambda t: (-t[1][0], -t[1][1])) if a != "London"][:n] or MORE.get(d, [])
say("places for", sum(1 for d in D if place[d]), "districts, none for", " ".join(d for d in D if not place[d]))

def write(path, title, keys, frame=960, tall=900, extra={}):
    u = shapely.total_bounds([D[a] for a in keys]); k = min((frame - 16) / (u[2] - u[0]), (tall - 16) / (u[3] - u[1])); w, h = frame, round(k * (u[3] - u[1]) + 16)
    ox = (w - k * (u[2] - u[0])) / 2; put = lambda s: affinity.affine_transform(s, [k, 0, 0, -k, ox - u[0] * k, 8 + u[3] * k])
    arcs, f, whole = [], [], collections.defaultdict(list)
    def ring(c):
        q = np.round(np.asarray(c) * 10).astype(int); q = q[np.r_[True, (np.diff(q, axis=0) != 0).any(1)]]
        if len(q) < 4: return None
        arcs.append(np.vstack([q[:1], np.diff(q, axis=0)]).ravel().tolist()); return [len(arcs) - 1]
    for a, s in zip(keys, shapely.coverage_simplify([put(D[a]) for a in keys], 0.5)):
        qs = sorted((q for q in shapely.get_parts(s) if q.geom_type == "Polygon"), key=lambda q: -q.area); pp = []
        for j, q in enumerate(qs):
            if j and q.area < 1.5: continue
            r = [ring(q.exterior.coords)] + [ring(t.coords) for t in q.interiors]
            if r[0]: pp.append([t for t in r if t])
        whole[area(a)] += [Polygon(q.exterior) for j, q in enumerate(qs) if not j or q.area >= 1.5]
        f.append(dict(i=a, n=f"{a} {', '.join(towns(a))}".strip(), k=count[a], p=pp))
    st = []  # the outline of each area, from the same simplified lines
    for a, qs in whole.items():
        rs = [[t] for q in shapely.get_parts(shapely.union_all(qs, grid_size=0.01)) if q.geom_type == "Polygon" and (t := ring(q.exterior.coords))]; st.append(dict(i=a, n=a, p=rs))
    save(path, dict(key=path.stem, title=title, w=w, h=h, s=[0.1, 0.1], t=[0, 0], arcs=arcs, f=f, st=st, fit=[float(k), float(ox - u[0] * k), float(8 + u[3] * k)], **extra)); return path.stat().st_size

area = lambda d: re.match("[A-Z]+", d).group(0); key = lambda d: (area(d), int(d[len(area(d)):])); base = json.load(open(AREAS, encoding="utf-8")); per = collections.defaultdict(list)
for d in sorted(D, key=key): per[area(d)].append(d)
sizes = [write(UK / "d" / f"{a}.json", f"{r['n']} postcode districts", per[a]) for r in base["f"] if (a := r["i"]) in per]
lon = [d for a in LONDON for d in per[a]]; b = write(LON / "london.json", "London postcode districts", lon, 960, 900, dict(b={d: [x for x, _ in borough[d].most_common(2)] for d in lon}))
for r in base["f"]: r["k"] = len(per.get(r["i"], [])) ; r["c5"] = sum(count[d] for d in per.get(r["i"], []))
base.pop("src"); base["frames"] = True  # the outlines are frames around London, not land
save(UK / "uk.json", base)
back = Transformer.from_crs(27700, 4326, always_xy=True)
def geo(path, items):
    s = shapely.coverage_simplify([x[1] for x in items], 60 if "london" in path.name else 150 if "districts" in path.name else 250); fs = []
    for (pr, _), q in zip(items, s):
        q = shapely.transform(q, lambda c: np.round(np.column_stack(back.transform(c[:, 0], c[:, 1])), 5)); fs.append(dict(type="Feature", properties=pr, geometry=tidy(shapely.geometry.mapping(q))))
    save(path, dict(type="FeatureCollection", attribution="Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026. Contains National Statistics data © Crown copyright and database right 2026.", features=fs)); say(path.name, path.stat().st_size // 1024, "KB")
geo(UK / "uk-postcode-areas.geojson", [(dict(area=r["i"], name=r["n"].split(" ", 1)[1]), shapely.union_all([D[d] for d in per[r["i"]]]) if r["i"] in per else ni) for r in base["f"]])
nmx = {r["i"]: r["n"].split(" ", 1)[1] for r in base["f"]}  # all districts, for github.com/geoteamjulius/uk-postcode-geojson
geo(WORK / "uk-postcode-districts.geojson", [(dict(district=d, area=area(d), area_name=nmx[area(d)], places="; ".join(towns(d))), D[d]) for d in sorted(D, key=key)])
geo(LON / "london-postcode-districts.geojson", [(dict(district=d, places=towns(d)), D[d]) for d in lon])
save(WORK / "hold.json", [[dis[j], int(xy[j][0]), int(xy[j][1])] for j in np.flatnonzero(held)])
with open(UK / "uk-postcode-districts.csv", "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["district", "area", "area_name", "places", "postcodes"]); nm = {r["i"]: r["n"].split(" ", 1)[1] for r in base["f"]}
    for d in sorted(D, key=key): w.writerow([d, area(d), nm[area(d)], "; ".join(towns(d)), count[d]])
say("area files", len(sizes), "largest", max(sizes) // 1024, "KB, together", sum(sizes) // 1024, "KB; London", b // 1024, "KB,", len(lon), "districts")
