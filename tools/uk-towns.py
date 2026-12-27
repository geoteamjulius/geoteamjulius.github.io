"""Data only for the pictures of /uk-postcode-map/<area>/ (tools/uk-pictures.mjs): python tools/uk-towns.py opname.zip adm1.zip WORK_DIR
WORK_DIR/uk-towns.json: [name, easting, northing, rank] from OS Open Names (Open Government Licence); larger kinds first, then the larger built-up area.
WORK_DIR/uk-near.json: land around Great Britain (Northern Ireland, Ireland, Isle of Man, France) on the British grid, from Natural Earth (public domain)."""
import csv, io, json, pathlib, sys, zipfile
import numpy as np, shapefile, shapely
from pyproj import Transformer
from shapely.geometry import shape
KIND = {"City": 5, "Town": 4, "Suburban Area": 3, "Village": 2}; work = pathlib.Path(sys.argv[3]); work.mkdir(exist_ok=True)
best = {}; z = zipfile.ZipFile(sys.argv[1])
for n in z.namelist():
    if n.startswith("Data/") and n.endswith(".csv"):
        for r in csv.reader(io.TextIOWrapper(z.open(n), "utf-8-sig")):
            if r[6] == "populatedPlace" and r[7] in KIND:
                name = r[4] if r[5] == "eng" and r[4] else r[2]
                size = (int(r[14]) - int(r[12])) * (int(r[15]) - int(r[13])) if r[12] else 0
                if name != "London": best[r[0]] = [name.replace("City of Westminster", "Westminster"), round(float(r[8])), round(float(r[9])), KIND[r[7]] * 1e9 + min(size, 9e8)]
out = sorted(best.values(), key=lambda t: -t[3])
(work / "uk-towns.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
s = shapefile.Reader(sys.argv[2]); T = Transformer.from_crs(4326, 27700, always_xy=True); land = {}; box = shapely.box(-11, 49, 3.5, 61.5)
for r in s.iterShapeRecords(fields=["geonunit", "adm0_a3"]):
    k = r.record["adm0_a3"]
    if k in ("IRL", "FRA", "IMN") or r.record["geonunit"] == "Northern Ireland":
        g = shapely.make_valid(shape(r.shape.__geo_interface__)).intersection(box)
        if not g.is_empty: land.setdefault("NI" if k == "GBR" else k, []).append(shapely.transform(g, lambda c: np.column_stack(T.transform(c[:, 0], c[:, 1]))))
rings = {k: [np.round(np.asarray(p.exterior.coords)).astype(int).tolist() for p in shapely.get_parts(shapely.union_all(v).simplify(100)) if p.geom_type == "Polygon"] for k, v in land.items()}
(work / "uk-near.json").write_text(json.dumps(rings, separators=(",", ":")), encoding="utf-8")
print(len(out), "places", {k: len(v) for k, v in rings.items()})
