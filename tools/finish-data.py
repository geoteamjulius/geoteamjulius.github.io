"""Duomenys teritorijų žemėlapio galutiniam piešimui naršyklėje (D-201).
Paleisti iš eksperimento šaknies: .venv/Scripts/python produktai/geoteam-root/tools/finish-data.py
Su papildomu uk-towns.json keliu (iš tools/uk-towns.py) dar įrašo postcode-territory-map/towns.json: [vardas, rytai, šiaurė] dešimtimis metrų, didžiausi priekyje.
Įrašo Helvetica pločius į finish.js, o Šiaurės Airijos kontūrą ir sričių rėmus (metrais) – į postcode-territory-map/extra.json."""
import json, pathlib, re, sys
import shapely
from PIL import ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[3]; sys.path.insert(0, str(ROOT / "scripts/zemelapiai"))
import teritorijos as T
OUT = ROOT / "produktai/geoteam-root/postcode-territory-map"
def widths(f):
    font = ImageFont.truetype(f"C:/Windows/Fonts/{f}.ttf", 1000)
    return [round(font.getlength(bytes([b]).decode("cp1252", "replace"))) for b in range(32, 256)]
js = OUT / "finish.js"; t = js.read_text(encoding="utf-8")
t, n = re.subn(r"/\*WIDTHS\*/.*?/\*END\*/", lambda _: "/*WIDTHS*/" + json.dumps([widths("arial"), widths("arialbd")], separators=(",", ":")) + "/*END*/", t); assert n == 1
js.write_text(t, encoding="utf-8", newline="\n")
D = T.load(); boxes = {}
for d, (g, *_) in D.items():
    a = T.area(d); b = g.bounds; o = boxes.get(a, b); boxes[a] = (min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3]))
bt = [[[round(x), round(y)] for x, y in r.coords] for p in shapely.get_parts(shapely.simplify(D["BT"][0], 60)) if p.area > 2e5 for r in [p.exterior, *p.interiors]]
(OUT / "extra.json").write_text(json.dumps({"boxes": {a: [round(v) for v in b] for a, b in sorted(boxes.items())}, "bt": bt}, separators=(",", ":")), encoding="utf-8", newline="\n")
if len(sys.argv) > 1:
    towns = [q for q in json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")) if q[3] >= 4e9 or q[3] >= 3e9 + 4e6]
    cities = sum(q[3] >= 5e9 for q in towns) + 1
    (OUT / "towns.json").write_text(json.dumps({"cities": cities, "towns": [["London", 53000, 18040]] + [[q[0], round(q[1] / 10), round(q[2] / 10)] for q in towns]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n"); print(cities, "didmiesčiai,", len(towns) + 1, "vietų")
print(len(boxes), "sričių,", sum(map(len, bt)), "BT taškų,", (OUT / "extra.json").stat().st_size, "baitų")
