"""places5.json: miestai 5 skaitmenų žemėlapiui (metrais / 10, kaip zip5-data.py tinklelyje). .odoo-dev/venvgeo/Scripts/python tools/zip5-places.py ne_10m_populated_places_simple.zip"""
import json, pathlib, sys
import shapefile
from pyproj import Transformer
T = Transformer.from_crs(4269, "+proj=aea +lat_1=29.5 +lat_2=45.5 +lat_0=37.5 +lon_0=-96 +datum=NAD83 +units=m", always_xy=True); out = []
for x in shapefile.Reader(sys.argv[1]).iterRecords():
    if x["adm0_a3"] == "USA" and x["adm1name"] not in ("Alaska", "Hawaii"): a = T.transform(x["longitude"], x["latitude"]); out.append((x["pop_max"], "Washington, DC" if x["name"].startswith("Washington, ") else x["name"].strip(), a))
out.sort(key=lambda q: -q[0]); p = pathlib.Path(__file__).resolve().parents[1] / "zip-code-territory-map/places5.json"
p.write_text(json.dumps({"cities": sum(q[0] >= 900000 for q in out), "towns": [[n, round(a[0] / 10), round(a[1] / 10)] for _, n, a in out]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"); print(len(out))
