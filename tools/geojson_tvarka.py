"""GeoJSON failų tvarkymas: savęs nekertantys daugiakampiai ir RFC 7946 kontūrų kryptis (išorinis prieš laikrodžio rodyklę).
Naudojimas: py tools/geojson_tvarka.py failas.geojson ...   (--check tik tikrina). Kviečia ir uk-data.py bei zip3-data.py."""
import json, sys
from pathlib import Path
from shapely import make_valid, set_precision
from shapely.geometry import MultiPolygon, mapping, shape
from shapely.geometry.polygon import orient


def polys(g):
    if g.geom_type == "Polygon": return [g]
    return [p for q in getattr(g, "geoms", []) for p in polys(q)]


def tidy(geom):
    """GeoJSON geometrija -> tvarkinga GeoJSON geometrija. Taisyklingų daugiakampių taškai nekeičiami, tik jų eilės kryptis."""
    g = shape(geom); a = g.area
    if not g.is_valid:
        g = make_valid(g)
        for grid in (1e-5, 1e-6, 1e-7):  # susikirtimo taškai suapvalinami taip, kad daugiakampis liktų taisyklingas
            r = MultiPolygon([p for p in polys(set_precision(g, grid)) if p.area > 1e-9])
            if r.is_valid: g = r; break
        else: raise ValueError("nepavyko sutvarkyti")
        if abs(g.area - make_valid(shape(geom)).area) > 1e-3 * a: raise ValueError("plotas pakito")
    ps = [orient(p, 1.0) for p in polys(g)]
    m = mapping(ps[0] if len(ps) == 1 else MultiPolygon(ps))
    r = lambda c: [r(x) for x in c] if isinstance(c[0], (tuple, list)) else [round(x, 7) for x in c]
    return dict(type=m["type"], coordinates=r(m["coordinates"]))


def problems(d):
    out = []
    for f in d["features"]:
        g = shape(f["geometry"]); n = next(iter(f["properties"].values()))
        if not g.is_valid or g.is_empty: out.append((n, "kerta save"))
        if any(not p.exterior.is_ccw or any(h.is_ccw for h in p.interiors) for p in polys(g)): out.append((n, "kryptis"))
    return out


if __name__ == "__main__":
    bad = 0
    for p in map(Path, [a for a in sys.argv[1:] if a != "--check"]):
        d = json.loads(p.read_text(encoding="utf-8")); before = problems(d)
        if "--check" not in sys.argv:
            for f in d["features"]: f["geometry"] = tidy(f["geometry"])
            p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
        after = problems(d); bad += len(after)
        c = lambda b: f"kerta save {sum(x[1] == 'kerta save' for x in b)}, kryptis {sum(x[1] == 'kryptis' for x in b)}"
        print(p.name, len(d["features"]), "| prieš:", c(before), "| po:", c(after))
    sys.exit(bool(bad))
