// node tools/zip3-test.mjs  – /3-digit-zip-code-map/: reading of pasted lists against a separate count, files against each other.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const dir = path.resolve(import.meta.dirname, "../3-digit-zip-code-map"), Z = createRequire(import.meta.url)(path.join(dir, "map.js")), rd = (f) => fs.readFileSync(path.join(dir, f), "utf8"), m = Z.decode(JSON.parse(rd("zip3.json")));
let bad = 0, n = 0; const ok = (a, t) => { n++; if (!a) { bad++; console.log("FAIL", t); } };
const one = (t) => { const r = Z.read(m, t); return JSON.stringify([r.sums, r.bad.map((b) => b[0]), r.counted]); }, is = (t, w) => ok(one(t) === JSON.stringify(w), `${JSON.stringify(t)} -> ${one(t)}`);
is("ZIP\tSales\n02139\t5\n2139\t6\n02139-4307\t7\n021394307\t1", [{ "021": 19 }, [], false]);
is("10001 5400\n10002 100", [{ 100: 5500 }, [], false]); is("77002,\"$1,200.50\"\n77003;(200)", [{ 770: 1000.5 }, [], false]); is("77002\n77003\n10001", [{ 100: 1, 770: 2 }, [], true]);
is("770\t5\n021\t2\n21\t3", [{ 770: 5, "021": 5 }, [], false]); is("77002\t1\n926\t5\nK1A 0B1\t3\n94203\t2\n00901\t1\n77002\tn/a\n77002\t", [{ 770: 1 }, [2, 3, 4, 5, 6, 7], false]); is("\n\n", [{}, [], true]);
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, want = {}, lines = [];
for (let i = 0; i < 20000; i++) { const r = m.f[Math.floor(rnd() * m.f.length)], z = r.i + String(Math.floor(rnd() * 99) + 1).padStart(2, "0"), v = Math.floor(rnd() * 5000); want[r.i] = (want[r.i] || 0) + v; lines.push(`${i % 3 ? z : i % 2 ? String(+z) : z + "-1234"}\t${v.toLocaleString("en-US")}`); }
const t0 = performance.now(), big = Z.read(m, lines.join("\n")); Z.svg(m, { labels: true, ...Z.classes(big.sums) }); const ms = Math.round(performance.now() - t0);
ok(big.used === 20000 && Object.keys(want).every((k) => want[k] === big.sums[k]) && Object.keys(want).length === Object.keys(big.sums).length, "20,000 rows");
const all = m.f.map((r) => r.i).sort().join(), ids = (t, re) => [...t.matchAll(re)].map((x) => x[1]).sort().join();
ok(ids(rd("us-3-digit-zip-code-map.svg"), /id="zip-(\d{3})"/g) === all, "svg"); ok(ids(rd("us-3-digit-zip-code-map-labeled.svg"), /id="zip-(\d{3})"/g) === all, "labeled svg"); ok(ids(rd("us-3-digit-zip-codes.csv"), /^(\d{3}),/gm) === all, "csv");
const g = JSON.parse(rd("us-3-digit-zip-codes.geojson")); ok(g.features.map((f) => f.id).sort().join() === all, "geojson"); ok(ids(rd("index.html"), /<tr data-s="[^"]+"><td>(\d{3})/g) === all, "list");
// GeoJSON: known places lie in the right area.
const inside = (f, x, y) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).some((p) => p.reduce((c, ring) => { for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; }, false));
for (const [z, x, y] of [["770", -95.365, 29.758], ["606", -87.65, 41.85], ["852", -111.83, 33.41], ["995", -149.86, 61.2], ["968", -157.83, 21.3], ["372", -86.78, 36.15], ["891", -115.17, 36.15]]) { const got = g.features.filter((f) => inside(f, x, y)).map((f) => f.id).join(); ok(got === z, `${z} got ${got}`); }
for (const s of m.st) { const v = Z.viewOf(m, s.i), b = s.box; ok(v[0] <= b[0] && v[1] <= b[1] && v[0] + v[2] >= b[2] && v[1] + v[3] >= b[3] && Math.abs(v[2] / v[3] - m.w / m.h) < 0.01, `view ${s.i}`); ok(m.f.some((r) => r.ss.includes(s.i)), `list ${s.i}`); }
console.log(`${n} checks, ${bad} failed; 20,000 rows read and drawn in ${ms} ms`); process.exitCode = bad ? 1 : 0;
