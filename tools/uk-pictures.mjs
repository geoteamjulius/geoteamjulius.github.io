// Drawing of the PNG and PDF of /uk-postcode-map/<area>/ : coloured districts, neighbouring areas, sea and towns. Used by tools/uk-area-pages.mjs. The editable SVG stays plain and is not made here.
// WORK_DIR holds uk-towns.json and uk-near.json from tools/uk-towns.py.
import fs from "node:fs"; import path from "node:path";
const FILL = ["#fde2a7", "#cfe8b4", "#f9c9b8", "#d9cdef", "#bfe3e0", "#f6d3e3", "#e6dcc0", "#c9d6f2"], W = 960, HEAD = 74, FOOT = 20;
const r1 = (n) => Math.round(n * 10) / 10;

const inside = (rings, x, y) => { let c = false; for (const p of rings) for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
// On the coast the drawn line is simpler than the real one, so a harbour town may lie just outside it.
const close = (polys, x, y, far = 1200) => polys.some((q) => q[0].some((p, i, t) => { const n = t[(i + 1) % t.length], dx = n[0] - p[0], dy = n[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - p[0] - u * dx, y - p[1] - u * dy) < far; }));
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export function painter(maps, work, Z, credit) { // maps: { TN: decoded district file with fit }
    const read = (f) => JSON.parse(fs.readFileSync(path.join(work, f), "utf8")), towns = read("uk-towns.json"), near = read("uk-near.json"), esc = Z.esc;
    const grid = {}; // every district on the British grid
    for (const [a, m] of Object.entries(maps)) { const [k, ox, oy] = m.fit; grid[a] = { f: m.f.map((r) => ({ i: r.i, polys: r.polys.map((q) => q.map((t) => t.map(([x, y]) => [(x - ox) / k, (oy - y) / k]))) })), st: m.st.flatMap((r) => r.polys.map((q) => q.map((t) => t.map(([x, y]) => [(x - ox) / k, (oy - y) / k])))) }; }
    const boxOf = (polys) => { const b = [1e12, 1e12, -1e12, -1e12]; for (const q of polys) for (const [x, y] of q[0]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
    const boxes = Object.fromEntries(Object.entries(grid).map(([a, g]) => [a, boxOf(g.st)]));

    return function picture(a, town) {
        const m = maps[a], [ok, oox, ooy] = m.fit; let [x0, y0, x1, y1] = boxes[a];
        const pad = Math.max(x1 - x0, y1 - y0) * 0.045; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
        const w = x1 - x0, h = y1 - y0, min = 1.3, max = 1.75; // search results show wide pictures larger
        if (w / h < min) { const d = (h * min - w) / 2; x0 -= d; x1 += d; } else if (w / h > max) { const d = (w / max - h) / 2; y0 -= d; y1 += d; }
        const k = W / (x1 - x0), H = Math.round(k * (y1 - y0)), at = ([x, y]) => [r1((x - x0) * k), r1((y1 - y) * k)];
        const thin = (t) => { const o = []; for (const c of t) { const p = at(c), l = o.at(-1); if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.5) o.push(p); } return o.length > 2 ? `M${o.map((p) => p.join()).join("L")}Z` : ""; };
        const d = (polys) => polys.filter((q) => hit(boxOf([q]), [x0, y0, x1, y1])).map((q) => q.map(thin).join("")).join("");
        const seen = Object.keys(grid).filter((b) => hit(boxes[b], [x0, y0, x1, y1])), others = seen.filter((b) => b !== a);

        // Neighbouring districts never share a colour.
        const own = grid[a].f, corner = new Map(), next = own.map(() => new Set());
        own.forEach((r, i) => { for (const q of r.polys) for (const t of q) for (const p of t) { const c = p.map(Math.round).join(), s = corner.get(c); if (s) s.add(i); else corner.set(c, new Set([i])); } });
        for (const s of corner.values()) for (const i of s) for (const j of s) if (i !== j) next[i].add(j);
        const color = []; own.forEach((r, i) => { const used = new Set([...next[i]].map((j) => color[j])), n = FILL.map(() => 0); color.forEach((c) => n[c]++); color[i] = FILL.map((_, c) => c).filter((c) => !used.has(c)).sort((p, q) => n[p] - n[q])[0] ?? 0; });

        const box = [], put = (b) => box.push(b), free = (b) => b[0] > 3 && b[1] > 3 && b[2] < W - 3 && b[3] < H - 3 && !box.some((o) => hit(o, b)), halo = 'paint-order="stroke" stroke="#fff" stroke-linejoin="round"';
        // District codes: where the plain map has them, smaller only where the district is small.
        const px = Object.fromEntries(own.map((r) => [r.i, r.polys.map((q) => q.map((t) => t.map(at)))]));
        const around = (c, x = c.X, y = c.Y, z = c.size) => { const half = c.i.length * z * 0.31; return [x - half - 1, y - z * 0.42, x + half + 1, y + z * 0.42]; };
        const codes = [...Z.svg(m, { labels: true, px: W, credit: "" }).matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)">([A-Z]+\d+)</g)].map(([, x, y, s, i]) => {
            const [X, Y] = at([(+x - oox) / ok, (ooy - (+y - s * 0.36)) / ok]); return { i, X, Y, size: Math.max(7, Math.min(18, (s * 1.45 * k) / ok)) };
        });
        // Another place for a code: still inside its district, away from the boxes given; a little smaller if need be.
        const place = (c, busy) => { for (const z of [c.size, c.size * 0.85, c.size * 0.7].filter((v) => v >= 7 || v === c.size)) for (let r = 0; r <= 60; r += 4) for (let t = 0; t < (r ? 16 : 1); t++) {
            const x = r1(c.X + r * Math.cos((t * Math.PI) / 8)), y = r1(c.Y + r * Math.sin((t * Math.PI) / 8)), b = around(c, x, y, z);
            if (px[c.i].some((q) => inside(q, x, y) && inside(q, b[0] + z * 0.4, y) && inside(q, b[2] - z * 0.4, y)) && !busy.some((o) => hit(o, b))) return { ...c, X: x, Y: y, size: z }; } return null; };
        codes.forEach((c, i) => { const n = place(c, codes.slice(0, i).map((o) => around(o))); if (n) codes[i] = n; });
        // Main towns: the largest first; codes that are in the way move aside, and if they cannot, the town tries its next place.
        const ownRings = grid[a].st, names = new Set(), dots = [], fits = (b) => b[0] > 3 && b[1] > 3 && b[2] < W - 3 && b[3] < H - 3;
        const mine = towns.filter(([, E, N]) => E > x0 && E < x1 && N > y0 && N < y1 && (ownRings.some((q) => inside(q, E, N)) || (close(ownRings, E, N) && !others.some((b) => grid[b].st.some((q) => inside(q, E, N)))))), main = mine.filter((t) => t[3] >= 4e9);
        const spots = (x, y, len, size, far) => (far ? [0, 9, 18, 27, 36] : [0]).flatMap((o) => [[x + 6 + o / 3, "start", y + size * 0.35 + o], [x - 6 - o / 3, "end", y + size * 0.35 + o], [x + 6 + o / 3, "start", y + size * 0.35 - o], [x - 6 - o / 3, "end", y + size * 0.35 - o], [x, "middle", y - 7 - o], [x, "middle", y + size + 3 + o]]).map(([tx, anchor, ty]) => { const l = anchor === "start" ? tx : anchor === "end" ? tx - len : tx - len / 2; return { tx, anchor, ty, b: [l - 2, ty - size * 0.85, l + len + 2, ty + size * 0.25] }; });
        const label = (name, x, y, big, size, s, dot = true) => { names.add(name); dots.push(`${dot ? `<circle cx="${x}" cy="${y}" r="${big ? 3.4 : 2.4}" fill="#1d2126" stroke="#fff"/>` : ""}<text x="${r1(s.tx)}" y="${r1(s.ty)}" font-size="${size}" text-anchor="${s.anchor}"${big ? ' font-weight="bold"' : ""} ${halo} stroke-width="3">${esc(name)}</text>`); };
        const missed = [];
        for (const [name, E, N] of main.slice(0, 16)) {
            const size = 15, [x, y] = at([E, N]), dot = [x - 4, y - 4, x + 4, y + 4]; let done = false;
            if (names.has(name)) continue;
            for (const bare of [false, true]) if (!done) for (const s of spots(x, y, name.length * size * 0.56, size, true)) { // bare: a code sits on the spot itself, so the name stands beside it without a dot
                if (!fits(s.b) || box.some((o) => hit(o, s.b) || (!bare && hit(o, dot)))) continue;
                const moved = new Map(); let good = true;
                for (const [i, c] of codes.entries()) { if (!hit(around(c), s.b) && (bare || !hit(around(c), dot))) continue; const n = place(c, [...box, s.b, dot, ...codes.filter((_, j) => j !== i).map((o, _j) => around(o))]); if (n) moved.set(i, n); else { good = false; break; } }
                if (!good || (moved.size > 1 && [...moved.values()].some((p, i, l) => l.some((q, j) => j > i && hit(around(p), around(q)))))) continue;
                for (const [i, n] of moved) codes[i] = n; put(s.b); if (!bare) put(dot); label(name, x, y, true, size, s, !bare); done = true; break;
            }
            if (!done) missed.push(name);
        }
        for (const c of codes) put(around(c));
        // Large letters of the neighbours, in the middle of the part that can be seen.
        const letters = others.map((b) => {
            const polys = grid[b].st.map((q) => q.map((t) => t.map(at))), step = 16, on = new Set(), spots = [];
            for (let y = 8; y < H; y += step) for (let x = 8; x < W; x += step) if (polys.some((q) => inside(q, x, y))) { on.add(`${x},${y}`); spots.push([x, y]); }
            if (spots.length < 9) return "";
            let best = null; for (const [x, y] of spots) { let r = 0; while (r < 7 && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([p, q]) => on.has(`${x + p * step * (r + 1)},${y + q * step * (r + 1)}`))) r++; if ((!best || r > best[2]) && !box.some((o) => hit(o, [x - 24, y - 18, x + 24, y + 18]))) best = [x, y, r]; }
            if (!best?.[2]) return "";
            let size = Math.min(44, 14 + best[2] * 12); while (size > 26 && box.some((o) => hit(o, [best[0] - size * 0.75, best[1] - size * 0.4, best[0] + size * 0.75, best[1] + size * 0.4]))) size -= 3; put([best[0] - size * 0.75, best[1] - size * 0.4, best[0] + size * 0.75, best[1] + size * 0.4]);
            return `<text x="${best[0]}" y="${r1(best[1] + size * 0.36)}" font-size="${size}">${b}</text>`;
        }).join("");
        // Smaller places only fill a map with few towns: villages before suburbs, except where the whole area is a city.
        let left = Math.max(0, 9 - names.size); const small = mine.filter((t) => t[3] < 4e9), size = 12;
        if (main.length) small.sort((p, q) => (p[3] >= 3e9) - (q[3] >= 3e9) || q[3] - p[3]);
        for (const [name, E, N] of small) {
            if (!left) break; const [x, y] = at([E, N]), dot = [x - 4, y - 4, x + 4, y + 4]; if (names.has(name) || !free(dot)) continue;
            const s = spots(x, y, name.length * size * 0.53, size, false).find((q) => free(q.b)); if (s) { put(s.b); put(dot); label(name, x, y, false, size, s); left--; }
        }
        const n = own.length, sub = `${town} · ${n === 1 ? `district ${own[0].i}` : `${n} districts, ${own[0].i} to ${own.at(-1).i}`}`;
        const land = Object.values(near).flat().map((t) => `M${t.map((c) => at(c).join()).join("L")}Z`).join("");
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + HEAD + FOOT}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H + HEAD + FOOT}" fill="#fff"/>
<svg y="${HEAD}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#c9e4f5"/><path d="${land}" fill="#e9e7e1"/>
<g fill="#e9e7e1" stroke="#fff" stroke-width=".7">${others.map((b) => `<path d="${d(grid[b].f.flatMap((r) => r.polys))}"/>`).join("")}</g><g fill="none" stroke="#aaa69c" stroke-width="1.6" stroke-linejoin="round">${others.map((b) => `<path d="${d(grid[b].st)}"/>`).join("")}</g>
<g fill="#a19d93" font-weight="bold" text-anchor="middle">${letters}</g>
<g stroke="#7c6f5a" stroke-width=".9" stroke-linejoin="round">${own.map((r, i) => `<path fill="${FILL[color[i]]}" d="${d(r.polys)}"/>`).join("")}</g><path d="${d(grid[a].st)}" fill="none" stroke="#a3172c" stroke-width="3" stroke-linejoin="round"/>
<g fill="#1d2126">${dots.join("")}</g><g fill="#a3172c" font-weight="bold" text-anchor="middle">${codes.map((c) => `<text x="${c.X}" y="${r1(c.Y + c.size * 0.36)}" font-size="${r1(c.size)}" ${halo} stroke-width="3">${c.i}</text>`).join("")}</g></svg>
<text x="14" y="50" font-size="44" font-weight="bold" fill="#a3172c">${a}<tspan fill="#1d2126" dx="12" font-size="34">postcode map</tspan></text><text x="${W - 14}" y="48" font-size="${sub.length > 44 ? 17 : 21}" text-anchor="end" fill="#1d2126">${esc(sub)}</text>
<text x="${W - 6}" y="${H + HEAD + 14}" font-size="8" text-anchor="end" fill="#59636e">geoteam.app · ${esc(credit)}</text></svg>`;
        return { svg, w: W, h: H + HEAD + FOOT, colors: Math.max(...color) + 1, clash: own.some((_, i) => [...next[i]].some((j) => color[j] === color[i])), towns: names.size, missed, overlap: codes.filter((c, i) => codes.some((o, j) => j > i && hit(around(c), around(o)))).map((c) => c.i) };
    };
}
