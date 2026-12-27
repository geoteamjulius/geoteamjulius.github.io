"""Councils of each postcode district, for the 120 area pages. Usage: python tools/uk-councils.py codepo_gb.zip     (openpyxl; run after tools/uk-data.py)
OS Code-Point Open gives the council of every postcode. A district gets the councils that hold at least 5% of its postcode points, largest first, at most four.
Postcodes at one and the same point count once: hundreds of large-user codes sit at a sorting office, which can be in another council (EC3 had Islington).
Writes "b" into uk-postcode-map/d/<area>.json and london-postcode-map/london.json (the pages show it as a column), a last column into uk-postcode-districts.csv, and tools/uk-councils.json: the councils of each area with their share in percent."""
import collections, csv, io, json, pathlib, re, sys, zipfile
import openpyxl
UK = pathlib.Path(__file__).resolve().parents[1] / "uk-postcode-map"; z = zipfile.ZipFile(sys.argv[1])
OWN = {"City and County of the City of London": "City of London", "City of Kingston upon Hull (B)": "Hull", "City of Edinburgh": "City of Edinburgh"}
def clean(n):
    if n in OWN: return OWN[n]
    n = re.sub(r"\s*\(B\)$", "", n); n = re.sub(r"\s+London Boro$", "", n); n = re.sub(r"\s+District$", "", n)
    n = n.split(" - ")[-1].strip()  # Welsh councils: "Caerdydd - Cardiff"
    return re.sub(r"^(the )?(City|County|Vale)( of) ", lambda m: "Vale of " if m[2] == "Vale" else "", n, flags=re.I).replace("St. ", "St ")
name = {}; w = openpyxl.load_workbook(io.BytesIO(z.read("Doc/Codelist.xlsx")), read_only=True)
for s in ("DIS", "LBO", "MTD", "UTA"):
    for r in w[s].iter_rows(values_only=True):
        if r and r[1]: name[r[1]] = clean(r[0])
of, none, seen = collections.defaultdict(collections.Counter), collections.Counter(), set()
for n in z.namelist():
    if n.startswith("Data/CSV/") and n.endswith(".csv"):
        for r in csv.reader(io.TextIOWrapper(z.open(n), "utf-8")):
            if r[1] == "90" or not int(r[2]): continue
            d = re.match(r"[A-Z]+\d+", r[0].replace(" ", "")[:-3]).group(0)
            if (d, r[2], r[3]) in seen: continue
            seen.add((d, r[2], r[3]))
            if r[8]: of[d][name[r[8]]] += 1  # an unknown code stops the script
            else: none[d] += 1
lon = UK.parent / "london-postcode-map/london.json"; j = json.loads(lon.read_text(encoding="utf-8")); top = lambda d: [a for a, k in of[d].most_common(4) if k >= 0.05 * sum(of[d].values())]
j["b"] = {r["i"]: top(r["i"]) for r in j["f"]}; lon.write_text(json.dumps(j, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
rows, areas = {}, {}; empty = [d for d, b in j["b"].items() if not b]
for f in sorted((UK / "d").glob("*.json")):
    j = json.loads(f.read_text(encoding="utf-8")); whole = collections.Counter(); j["b"] = {}
    for r in j["f"]:
        whole += of[r["i"]]; j["b"][r["i"]] = top(r["i"])
        if not j["b"][r["i"]]: empty.append(r["i"])
    for r in j["f"]: rows[r["i"]] = "; ".join(j["b"][r["i"]])
    t = sum(whole.values()); areas[f.stem] = [[a, round(100 * k / t, 1)] for a, k in whole.most_common()]
    f.write_text(json.dumps(j, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
p = UK / "uk-postcode-districts.csv"; t = [r[:5] for r in csv.reader(io.StringIO(p.read_text(encoding="utf-8-sig")))]
with open(p, "w", encoding="utf-8-sig", newline="") as fh: csv.writer(fh).writerows([t[0] + ["councils"]] + [r + [rows[r[0]]] for r in t[1:]])
(UK.parent / "tools/uk-councils.json").write_text(json.dumps(areas, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
print(len(name), "councils,", len(areas), "areas; districts without one:", empty, "; points without one:", sum(none.values()))
