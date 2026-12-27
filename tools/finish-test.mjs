// node tools/finish-test.mjs – the drawing of the finished territory map (postcode-territory-map/finish.js) without a browser.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import zlib from "node:zlib";
const require = createRequire(import.meta.url), root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "postcode-territory-map"), T = require(path.join(dir, "preview.js")), F = require(path.join(dir, "finish.js"));
const X = JSON.parse(fs.readFileSync(path.join(dir, "extra.json"))), files = {}, num = (d) => +d.replace(/\D+/g, "");
for (const f of fs.readdirSync(path.join(root, "uk-postcode-map/d"))) files[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(root, "uk-postcode-map/d", f)));
const by = Object.fromEntries(Object.entries(files).map(([a, m]) => [a, m.f.map((f) => f.i).sort((p, q) => num(p) - num(q))])), every = Object.values(by).flat();
let n = 0, bad = 0; const ok = (name, good, more = "") => { n++; if (!good) { bad++; console.log("FAILED", name, more); } };
const ground = F.land(files, X.bt), inRing = (r, x, y) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
ok("all districts read", ground.D.size === every.length + 1, ground.D.size); ok("boxes hold their areas", Object.entries(X.boxes).every(([a, b]) => [...ground.D.values()].filter((d) => T.area(d.id) === a).every((d) => d.box[0] >= b[0] - 100 && d.box[1] >= b[1] - 100 && d.box[2] <= b[2] + 100 && d.box[3] <= b[3] + 100)));
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", areas = Object.keys(by), lists = {
    yorkshire: [fs.readFileSync(path.join(dir, "yorkshire-territory-list.csv"), "utf8").replace(/^\ufeff/, ""), "A3"], one: ["LS1,Anna", "A4"], whole: [areas.map((a, i) => `${a},Rep ${letters[i % 26]}`).join("\n") + "\nBT,Belfast", "A3"], big: [areas.map((a, i) => `${a},Rep ${i}`).join("\n"), "A0"],
    london: ["E,East\nEC,City\nN,North\nNW,North\nSE,South East\nSW,South West\nW,West\nWC,City", "A4"], colours: ["LS,Anna,#003366\nBD,Tom,#ffff00", "A4"], far: ["ZE,Shetland\nTR,Cornwall", "A2"], long: ["LS,A very long name of a territory that goes on and on until it cannot fit anywhere\nBD,B", "A4"], bt: ["BT,Belfast", "A4"], marks: ["LS,<b>&\"x\"\nBD,Tom’s – €5", "A4"],
};
for (const [name, [text, size]] of Object.entries(lists)) {
    const r = T.check(text, by); ok(name + " read", !r.why, r.why); if (r.why) continue;
    const P = F.plan(r, ground, { title: "Test " + name, size, ranges: (l) => T.ranges(l, by) }), svg = F.svg(P), drawn = new Map(P.items.filter((i) => i.id).map((i) => [i.id.slice(9), i]));
    ok(name + " paper", [P.W, P.H].sort((a, b) => a - b).join() === F.SIZES[size].join());
    ok(name + " every listed district is drawn in the colour of its territory", [...r.owner].every(([d, t]) => drawn.get(d)?.fill === P.fill.get(t)));
    ok(name + " other districts are grey", [...drawn].every(([d, i]) => r.owner.has(d) || i.fill === "#eceff2"));
    ok(name + " rows", P.rows.reduce((s, q) => s + q.n, 0) === r.owner.size && P.rows.length === r.names.length);
    ok(name + " no broken numbers", !/NaN|Infinity|undefined|null/.test(svg));
    ok(name + " texts on the paper", P.items.filter((i) => i.t).every((i) => { const w = F.wide(i.t, i.f, i.b), x = i.mid ? i.x - w / 2 : i.x; return x > 0 && x + w < P.W + 0.5 && i.y > 0 && i.y < P.H; }), JSON.stringify(P.items.filter((i) => i.t).find((i) => { const w = F.wide(i.t, i.f, i.b), x = i.mid ? i.x - w / 2 : i.x; return !(x > 0 && x + w < P.W + 0.5 && i.y > 0 && i.y < P.H); })));
    const pages = F.listed(P); ok(name + " list on the pages", P.rows.every((q) => q.list.split(" ").every((w) => pages.some((p) => p.items.some((i) => i.t && i.t.split(" ").includes(w))))) && pages.every((p) => p.items.every((i) => !i.t || (i.y < p.H - 10 && i.x + F.wide(i.t, i.f, i.b) < p.W - 5))));
    if (!F.writes(P)) { ok(name + " letters", false); continue; }
    const pdf = Buffer.from(await (await F.pdf(P)).arrayBuffer()), s = pdf.toString("latin1"), start = +/startxref\n(\d+)/.exec(s)[1], refs = [...s.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => +m[1]);
    ok(name + " PDF index", s.startsWith("%PDF-") && refs.every((at, i) => s.startsWith(`${i + 1} 0 obj`, at)));
    const first = /9 0 obj/.test(s) && refs[6], len = +/Length (\d+)/.exec(s.slice(first))[1], body = zlib.inflateSync(pdf.subarray(s.indexOf("stream\n", first) + 7, s.indexOf("stream\n", first) + 7 + len)).toString("latin1"); ok(name + " PDF balanced", (body.match(/(^|\s)q /g) || []).length === (body.match(/(^|\n)Q(\n|$)/g) || []).length && (body.match(/BT/g) || []).length === (body.match(/ET/g) || []).length);
    // a territory border may not run between two districts of one territory: look at the middle of every piece, 400 m to both sides
    if (name === "yorkshire" || name === "london") {
        const at = (x, y) => { for (const d of ground.D.values()) if (x > d.box[0] && x < d.box[2] && y > d.box[1] && y < d.box[3] && d.points.reduce((v, q) => v !== inRing(q, x, y), false)) return d.id; return null; }, own = [...r.owner.keys()], box = own.reduce((b, d) => { const q = ground.D.get(d).box; return [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }, [1e9, 1e9, -1e9, -1e9]);
        const cells = 160, grid = []; let wrong = 0, seen = 0; for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) grid.push(r.owner.get(at(box[0] + ((i + 0.5) / cells) * (box[2] - box[0]), box[1] + ((j + 0.5) / cells) * (box[3] - box[1]))) || "");
        const L = P.items.find((i) => i.l).l, D = P.items.filter((i) => i.id), paperBox = own.reduce((b, d) => { for (const p of drawn.get(d).p) for (const [x, y] of p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; }, [1e9, 1e9, -1e9, -1e9]), cw = (paperBox[2] - paperBox[0]) / cells, ch = (paperBox[3] - paperBox[1]) / cells;
        const lined = new Uint8Array(cells * cells); for (const p of L) for (let i = 1; i < p.length; i++) { const m = Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / (cw / 3)) || 1; for (let q = 0; q <= m; q++) { const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * q) / m, y = p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * q) / m, a = Math.floor((x - paperBox[0]) / cw), b = cells - 1 - Math.floor((y - paperBox[1]) / ch); if (a >= 0 && b >= 0 && a < cells && b < cells) lined[b * cells + a] = 1; } }
        for (let j = 0; j < cells; j++) for (let i = 0; i + 1 < cells; i++) { const a = grid[j * cells + i], b = grid[j * cells + i + 1]; if (a !== b && (a || b)) { seen++; let hit = false; for (let y = Math.max(0, j - 1); y <= Math.min(cells - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(cells - 1, i + 2); x++) hit ||= Boolean(lined[y * cells + x]); wrong += !hit; } }
        ok(name + " a line at every change of territory", wrong <= seen * 0.02, `${wrong} of ${seen}`);
        let loose = 0, all = 0; for (let j = 2; j < cells - 2; j++) for (let i = 2; i < cells - 2; i++) if (lined[j * cells + i]) { all++; const set = new Set(); for (let y = j - 2; y <= j + 2; y++) for (let x = i - 2; x <= i + 2; x++) set.add(grid[y * cells + x]); loose += set.size < 2; } ok(name + " no line inside a territory", loose <= all * 0.02, `${loose} of ${all}`);
    }
}
const same = (name, a, b) => { const P = F.plan(T.check(lists[name][0], by), ground, { title: "x", size: "A3", ranges: (l) => l.join() }); return P.fill.get(a) !== P.fill.get(b); }; ok("neighbours differ", same("london", "North", "East") && same("london", "City", "North"));
{ // a map changed by clicking is written as a list, and the list must give the same map
    let seed = 7; const rnd = (k) => (seed = (seed * 48271) % 2147483647) % k, pool = ["Anna", "Tom, north", 'Van "3"', "Territory 1", "Leeds & Co", "Żółć"]; let same = 0; const runs = 300;
    for (let i = 0; i < runs; i++) { const own = new Map(), names = pool.slice(0, 1 + rnd(pool.length)), colour = rnd(2) ? { ["=" + names[0]]: "#1557a8" } : {}; for (let k = 0; k < 1 + rnd(3); k++) for (const d of by[areas[rnd(areas.length)]]) if (rnd(4)) own.set(d, names[rnd(names.length)]); if (!own.size) { same++; continue; }
        const text = T.compose(own, names, colour, by), r = T.check(text, by); if (!r.why && r.owner.size === own.size && [...own].every(([d, t]) => r.owner.get(d) === t) && [...r.owner.values()].every((t) => t !== names[0] || r.colour["=" + t] === colour["=" + t])) same++; else if (bad < 3) console.log(text.slice(0, 300), r.why); }
    ok("lists written from clicks", same === runs, `${same} of ${runs}`);
}
let threw = ""; try { F.plan(T.check(every.slice(0, 1500).map((d, i) => `${d},Group ${letters[i % 26]}${letters[Math.floor(i / 26) % 26]}${letters[Math.floor(i / 676)]} east side`).join("\n"), by), ground, { title: "x", size: "A4", ranges: (l) => l.join() }); } catch (e) { threw = e.message; } ok("too many territories for the paper", threw === "legend", threw);
console.log(`${n} checks, ${bad} failed`); if (bad) process.exitCode = 1;
