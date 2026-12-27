"use strict";
/* The finished territory map, drawn in the browser from the checked list of preview.js: districts, territory borders, labels, legend, and the list on further pages.
   plan() makes one list of shapes in millimetres; svg() and pdf() write the same shapes, so both files look the same. Nothing is sent anywhere. */
const FINISH = (() => {
    const SIZES = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189], Letter: [215.9, 279.4], Tabloid: [279.4, 431.8], "18 x 24 in": [457.2, 609.6], "24 x 36 in": [609.6, 914.4], "36 x 48 in": [914.4, 1219.2] };
    const PALETTE = ["#8ecae6", "#ffb703", "#95d5b2", "#f4978e", "#cdb4db", "#e9c46a", "#80cbc4", "#f7a072", "#a5b4fc", "#c5e063", "#f5a3c7", "#c9b79c"];
    const CREDIT = "Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026. Borders drawn from postcode points, not official.";
    /* The words of the UK page; /zip-code-territory-map/ brings its own. posts: the heading of the count column, or nothing. */
    const WORDS = { one: "district", many: "districts", list: "Districts in each territory", count: "Districts", posts: "Postcodes", credit: CREDIT, sheet: [210, 297] };
    const INK = "#1d2126", LINE = "#2f3a45", GREY = "#59636e", NONE = "#eceff2";
    /* Widths of Helvetica (thousandths of the size) for the characters of Windows-1252 from 32 to 255. */
    const WIDTHS = /*WIDTHS*/[[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,750,556,750,222,556,333,1000,556,556,333,1000,667,333,1000,750,611,750,750,222,222,333,333,350,556,1000,333,1000,500,333,944,750,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500],[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,750,556,750,278,556,500,1000,556,556,333,1000,667,333,1000,750,611,750,750,278,278,500,500,350,556,1000,333,1000,556,333,944,750,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556]]/*END*/;
    const HIGH = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ", byte = (c) => { const n = c.codePointAt(0), i = HIGH.indexOf(c); return (n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : i >= 0 && n > 255 ? 128 + i : 0; };
    const wide = (text, size, bold) => { let w = 0; for (const c of text) { const b = byte(c); w += b ? WIDTHS[bold ? 1 : 0][b - 32] : 800; } return (w / 1000) * size; };
    const area = (d) => d.match(/^[A-Z]*/)[0], number = (d) => +(d.slice(area(d).length) || 0), order = (a, b) => (area(a) < area(b) ? -1 : area(a) > area(b) ? 1 : number(a) - number(b));
    const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), line = (q) => (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4);
    const dark = (c) => { const [r, g, b] = rgb(c).map(line), l = 0.2126 * r + 0.7152 * g + 0.0722 * b; return 1.05 / (l + 0.05) > (l + 0.05) / 0.0652; };
    const lab = (c) => { const [r, g, b] = rgb(c).map(line), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
    const differ = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

    /* Douglas-Peucker. Neighbours share an arc, so both get the same simplified line and no gap opens between them. */
    function simple(p, tol) {
        if (p.length < 3) { return p; }
        const keep = new Uint8Array(p.length), stack = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
        while (stack.length) {
            const [a, b] = stack.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], n = Math.hypot(dx, dy); let far = tol, at = -1;
            for (let i = a + 1; i < b; i++) { const ex = p[i][0] - p[a][0], ey = p[i][1] - p[a][1], v = n ? Math.abs(ex * dy - ey * dx) / n : Math.hypot(ex, ey); if (v > far) { far = v; at = i; } }
            if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
        }
        const out = p.filter((_, i) => keep[i]);
        return out.length < 4 && p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1] ? p : out; // a small island must not collapse
    }

    /* maps: {area: file of uk-postcode-map/d} (raw or decoded); bt: rings of Northern Ireland on the same grid. Everything comes out in metres of the British grid. */
    function land(maps, bt) {
        const D = new Map(), arcs = [];
        for (const m of Object.values(maps)) {
            const [k, ox, oy] = m.fit, base = arcs.length;
            for (const a of m.arcs) { let x = 0, y = 0; const p = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push([(x * m.s[0] + m.t[0] - ox) / k, (oy - y * m.s[1] - m.t[1]) / k]); } arcs.push({ p, by: [] }); }
            for (const f of m.f) {
                const rings = f.p.flat().map((ring) => ring.map((i) => (i < 0 ? { a: base + ~i, back: true } : { a: base + i, back: false })));
                D.set(f.i, { id: f.i, rings, n: f.k || 0, c: f.c ? [(f.c[0] - ox) / k, (oy - f.c[1]) / k, f.c[2] / k] : null });
            }
        }
        if (bt) { D.set("BT", { id: "BT", rings: bt.map((p) => { arcs.push({ p, by: [] }); return [{ a: arcs.length - 1, back: false }]; }), n: 0, c: null }); }
        for (const d of D.values()) {
            d.points = d.rings.map((r) => trace(r, arcs, "p")); d.box = [Infinity, Infinity, -Infinity, -Infinity];
            for (const r of d.points) { for (const [x, y] of r) { if (x < d.box[0]) { d.box[0] = x; } if (y < d.box[1]) { d.box[1] = y; } if (x > d.box[2]) { d.box[2] = x; } if (y > d.box[3]) { d.box[3] = y; } } }
            for (const r of d.rings) { for (const q of r) { if (!arcs[q.a].by.includes(d.id)) { arcs[q.a].by.push(d.id); } } }
        }
        // Outlines of states, when the file has them: thin lines that help to find the place.
        const sides = new Map(), one = Object.values(maps); if (one.length === 1) { for (const f of one[0].st || []) { for (const i of f.p.flat(2)) { const a = i < 0 ? ~i : i; sides.set(a, (sides.get(a) || 0) + 1); } } }
        return { D, arcs, states: [...sides].filter((q) => q[1] > 1).map((q) => arcs[q[0]].p) }; // a line with a state on one side only is the coast
    }
    function trace(ring, arcs, what) { const out = []; for (const q of ring) { const p = q.back ? arcs[q.a][what].slice().reverse() : arcs[q.a][what]; for (let i = out.length ? 1 : 0; i < p.length; i++) { out.push(p[i]); } } return out; }

    /* Which district is at a point: buckets of 8 km, then even-odd. */
    function finder(D) {
        const B = 8000, cells = new Map();
        for (const d of D.values()) { for (let i = Math.floor(d.box[0] / B); i <= d.box[2] / B; i++) { for (let j = Math.floor(d.box[1] / B); j <= d.box[3] / B; j++) { const id = i * 10000 + j; if (!cells.has(id)) { cells.set(id, []); } cells.get(id).push(d); } } }
        return (x, y, skip) => {
            for (const d of cells.get(Math.floor(x / B) * 10000 + Math.floor(y / B)) || []) {
                if (d.id === skip || x < d.box[0] || x > d.box[2] || y < d.box[1] || y > d.box[3]) { continue; }
                let on = false; for (const r of d.points) { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) { on = !on; } } }
                if (on) { return d.id; }
            }
            return null;
        };
    }

    /* Lines between territories, and which territories touch. Inside one area the districts share arcs; two areas come from two files, so there we look a little to both sides of each piece of the line. */
    function borders({ D, arcs }, owner) {
        const at = finder(D), near = new Map(), lines = [], touch = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!near.has(p)) { near.set(p, new Set()); } near.get(p).add(q); } };
        for (const arc of arcs) {
            const ts = arc.by.map((d) => owner.get(d));
            if (!ts.some(Boolean)) { continue; }
            if (arc.by.length > 1) { if (ts[0] !== ts[1]) { lines.push(arc.p); if (ts[0] && ts[1]) { touch(ts[0], ts[1]); } } continue; }
            const p = arc.p, own = arc.by[0], seg = []; let sea = true;
            for (let i = 1; i < p.length; i++) {
                const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / n, ny = (bx - ax) / n, mx = (ax + bx) / 2, my = (ay + by) / 2; let other = null;
                for (const o of [120, -120, 280, -280]) { other = at(mx + nx * o, my + ny * o, own); if (other) { break; } }
                const u = other && owner.get(other); if (other) { sea = false; } seg.push({ n, on: u !== ts[0] }); if (u && u !== ts[0]) { touch(ts[0], u); }
            }
            if (sea && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) { const ring = p.slice(); ring.island = true; lines.push(ring); continue; }
            // Pieces shorter than 500 m follow the pieces around them, so no loose dashes are left where two files do not meet exactly.
            const runs = []; for (const [i, q] of seg.entries()) { const last = runs[runs.length - 1]; if (last && last.on === q.on) { last.n += q.n; last.to = i + 1; } else { runs.push({ on: q.on, n: q.n, from: i, to: i + 1 }); } }
            for (const [i, q] of runs.entries()) { if (runs.length > 1 && q.n < 500) { q.on = (runs[i - 1] || runs[i + 1]).on; } }
            let cur = null; for (const q of runs) { if (!q.on) { cur = null; continue; } if (cur) { for (let i = q.from + 1; i <= q.to; i++) { cur.push(p[i]); } } else { cur = p.slice(q.from, q.to + 1); lines.push(cur); } }
        }
        return { lines, near };
    }

    function colours(names, given, near) {
        const fill = new Map(); for (const t of names) { if (given["=" + t]) { fill.set(t, given["=" + t].toLowerCase()); } }
        for (const t of names) {
            if (fill.has(t)) { continue; }
            const by = [...(near.get(t) || [])].map((u) => fill.get(u)).filter(Boolean), all = [...fill.values()];
            fill.set(t, PALETTE.map((c, i) => [Math.max(0, 15 - Math.min(99, ...by.map((v) => differ(c, v)))), all.filter((v) => differ(c, v) < 8).length, i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0][3]);
        }
        return fill;
    }

    /* A grid over the map: for every connected part of a label its size and the point farthest from its edge, where a name fits best. */
    function parts(cells, w, h) {
        const far = new Float32Array(w * h), seen = new Uint8Array(w * h), out = [], S = Math.SQRT2;
        const v = (x, y, l) => (x < 0 || y < 0 || x >= w || y >= h || cells[y * w + x] !== l ? 0 : far[y * w + x]);
        for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const i = y * w + x, l = cells[i]; if (l) { far[i] = Math.min(v(x - 1, y, l) + 1, v(x, y - 1, l) + 1, v(x - 1, y - 1, l) + S, v(x + 1, y - 1, l) + S); } } }
        for (let y = h - 1; y >= 0; y--) { for (let x = w - 1; x >= 0; x--) { const i = y * w + x, l = cells[i]; if (l) { far[i] = Math.min(far[i], v(x + 1, y, l) + 1, v(x, y + 1, l) + 1, v(x + 1, y + 1, l) + S, v(x - 1, y + 1, l) + S); } } }
        for (let i = 0; i < w * h; i++) {
            if (!cells[i] || seen[i]) { continue; }
            const l = cells[i], stack = [i], q = { l, area: 0, r: 0, x: 0, y: 0 }; seen[i] = 1;
            while (stack.length) { const j = stack.pop(), x = j % w, y = (j - x) / w; q.area++; if (far[j] > q.r) { q.r = far[j]; q.x = x; q.y = y; } for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const k = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && !seen[k] && cells[k] === l) { seen[k] = 1; stack.push(k); } } }
            out.push(q);
        }
        return out;
    }
    function paint(cells, w, h, rings, l) { // even-odd by lines; rings in cells
        let lo = Infinity, hi = -Infinity; for (const r of rings) { for (const p of r) { if (p[1] < lo) { lo = p[1]; } if (p[1] > hi) { hi = p[1]; } } }
        for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(h - 1, hi); y++) {
            const c = y + 0.5, xs = []; for (const r of rings) { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if (r[i][1] > c !== r[j][1] > c) { xs.push(((r[j][0] - r[i][0]) * (c - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]); } } }
            xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(w, xs[i + 1] - 0.5); x++) { cells[y * w + x] = l; } }
        }
    }

    /* r: the result of TERRITORY.check; opt: {title, size, ranges(list), towns: {cities, towns} or nothing}. */
    function plan(r, ground, opt) {
        const { D, arcs } = ground, say = { ...WORDS, ...opt.words }, owner = new Map([...r.owner].filter(([d]) => D.has(d))), names = r.names.filter((t) => [...owner.values()].includes(t)), { lines, near } = borders(ground, owner), fill = colours(names, r.colour, near);
        const num = new Map(), posts = new Map(), own = new Map(); for (const [d, t] of owner) { num.set(t, (num.get(t) || 0) + 1); posts.set(t, (posts.get(t) || 0) + D.get(d).n); if (!own.has(t)) { own.set(t, []); } own.get(t).push(d); }
        const entry = (i, t, f) => wide(`${i + 1} `, f, true) + wide(`${t} (${num.get(t)})`, f), longest = Math.max(...names.map((t, i) => entry(i, t, 3.6))) + 10.5;
        const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const d of owner.keys()) { const q = D.get(d).box; b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
        const pad = Math.max(b[2] - b[0], b[3] - b[1]) * 0.03; b[0] -= pad; b[1] -= pad; b[2] += pad; b[3] += pad;
        let best = null;
        for (const [W, H] of [SIZES[opt.size], SIZES[opt.size].slice().reverse()]) { // the direction in which the map is larger
            const s = Math.sqrt((W * H) / (297 * 420)), m = 10 * s, head = 15 * s, col = opt.legend !== false && W > H ? Math.min(Math.max(62, longest + 5) * s, (W - 2 * m) * 0.36) : 0, per = Math.max(1, Math.floor((W - 2 * m) / (Math.max(62, longest) * s)));
            const rows = opt.legend === false ? 0 : col ? names.length : Math.ceil(names.length / per), foot = 7 * s + (col ? 0 : rows * 6.5 * s + 4 * s), w = W - 2 * m - col, h = H - 2 * m - head - foot; let k = h > 0 ? Math.min(w / (b[2] - b[0]), h / (b[3] - b[1])) : -1;
            if (col && rows * 6.5 * s > h) { k = -1; } if (!best || k > best.k) { best = { k, W, H, s, m, head, col, per, w, h }; }
        }
        if (best.k <= 0) { throw new Error("legend"); } // too many territories for this paper
        const { k, W, H, s, m, head, col, per, w, h } = best, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, X = (x) => m + w / 2 + (x - cx) * k, Y = (y) => m + head + h / 2 - (y - cy) * k;
        const frame = [cx - w / 2 / k, cy - h / 2 / k, cx + w / 2 / k, cy + h / 2 / k], seen = [...D.keys()].filter((d) => { const q = D.get(d).box; return q[0] < frame[2] && q[2] > frame[0] && q[1] < frame[3] && q[3] > frame[1]; }).sort(order);
        const used = new Set(seen.flatMap((d) => D.get(d).rings.flat().map((q) => q.a))); for (const a of used) { arcs[a].q = simple(arcs[a].p, 0.04 / k).map(([x, y]) => [X(x), Y(y)]); }
        const items = [], G = (id, extra) => items.push({ g: id, ...extra }), title = opt.title || "Sales territories";
        const tf = Math.min(7.5 * s, (7.5 * s * (W - 2 * m)) / wide(title, 7.5 * s, true)); items.push({ t: title, x: m, y: m + 8 * s, f: tf, b: true, fill: INK });
        G("districts", { clip: [m, m + head, w, h] });
        for (const d of seen) { const t = owner.get(d); items.push({ p: D.get(d).rings.map((q) => trace(q, arcs, "q").slice(0, -1)), fill: t ? fill.get(t) : NONE, stroke: "#ffffff", w: 0.18 * s, id: "postcode-" + d, name: d + (t ? ": " + t : "") }); }
        if (ground.states.length) { G("state-lines", { clip: [m, m + head, w, h] }); items.push({ l: ground.states.map((p) => simple(p, 0.04 / k).map(([x, y]) => [X(x), Y(y)])), stroke: "#6b7682", w: 0.22 * s }); }
        G("territory-borders", { clip: [m, m + head, w, h] });
        const small = (p) => p.island && Math.max(...[0, 1].map((i) => { const v = p.map((q) => q[i]); return (Math.max(...v) - Math.min(...v)) * k; })) < 3 * s; // an outline would cover a very small island, or a gap between two files
        items.push({ l: lines.filter((p) => !small(p)).map((p) => simple(p, 0.04 / k).map(([x, y]) => [X(x), Y(y)])), stroke: LINE, w: 0.45 * s });
        // Two grids over the frame: territories for their names, districts for their labels.
        const cell = Math.max(w, h) / 900, gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), tg = new Int32Array(gw * gh), dg = new Int32Array(gw * gh), ti = new Map(names.map((t, i) => [t, i + 1]));
        for (const [i, d] of seen.entries()) { const rings = D.get(d).rings.map((q) => trace(q, arcs, "q").map(([x, y]) => [(x - m) / cell, (y - m - head) / cell])); paint(dg, gw, gh, rings, i + 1); if (owner.has(d)) { paint(tg, gw, gh, rings, ti.get(owner.get(d))); } }
        const mm = (q) => ({ l: q.l, area: q.area * cell * cell, r: q.r * cell, x: m + (q.x + 0.5) * cell, y: m + head + (q.y + 0.5) * cell }), whole = new Map(names.map((t) => [t, []]));
        for (const q of parts(tg, gw, gh).map(mm)) { whole.get(names[q.l - 1]).push(q); } for (const q of whole.values()) { q.sort((a, b) => b.area - a.area); }
        const spots = new Map(); for (const q of parts(dg, gw, gh).map(mm)) { const d = seen[q.l - 1]; if (!spots.has(d) || spots.get(d).r < q.r) { spots.set(d, q); } }
        const twins = new Set(names.filter((t) => names.some((u) => u !== t && differ(fill.get(t), fill.get(u)) < 8))), room = (q) => (q.area < 8 * s * s ? 0 : q.r);
        function label(list, small) {
            const texts = [], boxes = []; let bad = false;
            for (const [t, q, text] of list) {
                const f = small ? Math.min(4.2 * s, (q.r * 2) / Math.hypot(text.length * 0.56, 0.75)) : 4.2 * s, tw = wide(text, f, true), x = Math.min(Math.max(q.x, m + tw / 2), m + w - tw / 2); let y = q.y;
                const hit = () => boxes.find((v) => Math.abs(v[0] - x) < (v[2] + tw) / 2 && Math.abs(v[1] - y) < ((v[3] + f) / 2) * 1.15);
                for (let i = 0; !small && i < 40; i++) { const v = hit(); if (!v) { break; } y = v[1] + (y >= v[1] ? f * 1.2 : -f * 1.2); }
                bad = bad || Boolean(hit()) || Math.abs(y - q.y) > Math.max(q.r, f * 1.3) || tw > w;
                if (!small) { // a long name with a quarter of it over other territories misleads
                    let on = 0, n = 0; for (let a = x - tw / 2; a < x + tw / 2; a += cell) { for (let c = y - f / 2; c < y + f / 2; c += cell) { const i = Math.floor((a - m) / cell), j = Math.floor((c - m - head) / cell), v = i >= 0 && j >= 0 && i < gw && j < gh ? tg[j * gw + i] : 0; n++; if (v && v !== ti.get(t)) { on++; } } } bad = bad || on > 0.25 * n;
                }
                boxes.push([x, y, tw, f]); texts.push({ t: text, x, y: y + f * 0.35, f, b: true, mid: true, fill: "#111820", halo: (small ? 0.6 : 0.9) * s });
            }
            return { texts, boxes, bad };
        }
        const ready = names.filter((t) => whole.get(t).length); let got = label(ready.map((t) => [t, whole.get(t)[0], t]), false);
        const numbered = !opt.short && (got.bad || ready.length < names.length || [...twins].some((t) => whole.get(t).slice(1).some((q) => room(q) > 1.6 * s))), notes = [];
        if (numbered) {
            const list = names.flatMap((t, i) => whole.get(t).filter((q, j) => !j || room(q) > 1.6 * s).map((q) => [t, q, String(i + 1)])); got = label(list, true);
            const tiny = names.filter((t, i) => !got.boxes.some((v, j) => list[j][2] === String(i + 1) && v[3] >= 1.5)); if (tiny.length) { notes.push(`The numbers of these territories are very small at ${opt.size}, a larger page shows them better: ${tiny.join(", ")}`); }
        }
        if (opt.short) { got = label(names.flatMap((t) => whole.get(t).filter((q, j) => !j || room(q) > 1.6 * s).map((q) => [t, q, t])), true); } // names so short that they are written small instead of being numbered
        const same = names.flatMap((t, i) => names.slice(i + 1).filter((u) => near.get(t)?.has(u) && r.colour["=" + t] && r.colour["=" + u] && differ(fill.get(t), fill.get(u)) < 10).map((u) => `${t} and ${u} are neighbours, and their colours in the list are almost the same`));
        notes.push(...same, ...names.filter((t) => r.colour["=" + t] && Math.min(differ(fill.get(t), "#ffffff"), differ(fill.get(t), NONE)) < 10).map((t) => `The colour of ${t} is almost the same as the paper or the ${say.many} without a territory`));
        /* Towns help to see where a border runs. The cities are placed before the district labels, the smaller towns after them, only where there is room. */
        const placed = [], signs = [], clash = (x, y, tw, f) => got.boxes.some((v) => Math.abs(v[0] - x) < (v[2] + tw) / 2 && Math.abs(v[1] - y) < ((v[3] + f) / 2) * 1.05) || placed.some((v) => Math.abs(v[0] - x) < (v[2] + tw) / 2 && Math.abs(v[1] - y) < ((v[3] + f) / 2) * 1.05);
        function town([name, e, n], f) {
            const x = X(e * 10), y = Y(n * 10), r = f * 0.2, tw = wide(name, f) + f * 0.3; if (x < m + 1 || x > m + w - 1 || y < m + head + 1 || y > m + head + h - 1 || clash(x, y, r * 2, r * 2)) { return; }
            for (const [a, b] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -0.8], [1, 0.8], [-1, -0.8], [-1, 0.8]]) {
                const cx = x + a * (tw / 2 + r * 1.6), cy = y + b * f * (a ? 0.7 : 0.95); if (cx - tw / 2 < m || cx + tw / 2 > m + w || cy - f / 2 < m + head || cy + f / 2 > m + head + h || clash(cx, cy, tw, f)) { continue; }
                placed.push([cx, cy, tw, f], [x, y, r * 2, r * 2]); signs.push({ p: [Array.from({ length: 12 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 6), y + r * Math.sin((i * Math.PI) / 6)])], fill: "#111820", stroke: "#ffffff", w: 0.12 * s }, { t: name, x: cx, y: cy + f * 0.35, f, mid: true, fill: "#3a2a1a", halo: 0.5 * s }); return;
            }
        }
        const list = opt.towns ? opt.towns.towns.filter((q) => { const x = X(q[1] * 10), y = Y(q[2] * 10); return x > m && x < m + w && y > m + head && y < m + head + h; }) : [], cities = opt.towns ? new Set(opt.towns.towns.slice(0, opt.towns.cities)) : new Set();
        for (const q of list.filter((v) => cities.has(v)).slice(0, 40)) { town(q, 2.7 * s); }
        G("district-labels", { clip: [m, m + head, w, h] }); let hidden = 0;
        const spread = []; for (const d of seen) {
            const c = D.get(d).c, q = spots.get(d), mine = owner.has(d); let x, y, f = 0; if (c) { x = X(c[0]); y = Y(c[1]); f = c[2] * k; }
            if (q) { const v = q.r / Math.hypot(d.length * 0.3, 0.5); if (!c || v > f * 1.1) { x = q.x; y = q.y; f = v; } }
            f = Math.min(f, 2.6 * s); const half = wide(d, f) / 2; if (f < 0.9) { hidden += mine; continue; }
            if (x - half < m || x + half > m + w || y - f / 2 < m + head || y + f / 2 > m + head + h) { hidden += mine; continue; }
            if (got.boxes.some((v) => Math.abs(v[0] - x) < v[2] / 2 + half * 1.1 && Math.abs(v[1] - y) < (v[3] + f) * 0.5)) { hidden += mine; continue; }
            if (clash(x, y, half * 2, f)) { const to = q ? [-1, 1, -1.6, 1.6].find((g) => Math.abs(g * f) < q.r * 0.8 && !clash(x, y + g * f, half * 2, f)) : undefined; if (to === undefined) { hidden += mine; continue; } y += to * f; }
            spread.push([x, y, half * 2, f]); items.push({ t: d, x, y: y + f * 0.36, f, mid: true, fill: mine ? (dark(fill.get(owner.get(d))) ? "#ffffff" : INK) : "#8a949e" });
        }
        placed.push(...spread); for (const q of list.filter((v) => !cities.has(v)).slice(0, 400)) { if (signs.length < 180) { town(q, 2.2 * s); } }
        if (signs.length) { G("towns", { clip: [m, m + head, w, h] }); items.push(...signs); }
        if (hidden) { notes.push(`${hidden} ${say.one} label${hidden === 1 ? " does" : "s do"} not fit at ${opt.size} and ${hidden === 1 ? "is" : "are"} only in the list`); }
        G("territory-names"); items.push(...got.texts); G("legend"); const slot = col ? col - 5 * s : (W - 2 * m) / per;
        for (const [i, t] of opt.legend === false ? [] : names.entries()) {
            const f = 3.6 * s * Math.min(1, (slot - 7 * s) / entry(i, t, 3.6 * s)), x = col ? W - m - col + 5 * s : m + (i % per) * slot, y = col ? m + head + i * 6.5 * s : m + head + h + 4 * s + Math.floor(i / per) * 6.5 * s; let at = x + 6.5 * s; const base = y + 3.6 * s;
            items.push({ p: [[[x, y], [x + 4.5 * s, y], [x + 4.5 * s, y + 4.5 * s], [x, y + 4.5 * s]]], fill: fill.get(t), stroke: LINE, w: 0.2 * s });
            if (numbered) { items.push({ t: String(i + 1), x: at, y: base, f, b: true, fill: INK }); at += wide(`${i + 1} `, f, true); }
            items.push({ t, x: at, y: base, f, fill: INK }, { t: `(${num.get(t)})`, x: at + wide(t + " ", f), y: base, f, fill: GREY });
        }
        G("sources"); const cf = Math.min(1.9 * s, (1.9 * s * (W - 2 * m)) / wide(say.credit, 1.9 * s)); items.push({ t: say.credit, x: m, y: H - m + 2 * s, f: cf, fill: GREY });
        const all = [...r.notes.filter((n) => !/not in this quick preview/.test(n)), ...(owner.has("BT") ? ["Northern Ireland (BT) is drawn as one area, and its postcodes are not counted"] : []), ...notes];
        const rows = names.map((t, i) => ({ mark: numbered ? String(i + 1) : "", t, colour: fill.get(t), n: num.get(t), posts: posts.get(t), list: opt.ranges(own.get(t)) }));
        return { W, H, title, items, rows, say, notes: all, numbered, hidden, fill, texts: [title, ...names] };
    }

    /* The list of districts and the check, on A4 pages after the map. */
    function listed(P) {
        const { say } = P, pages = [], [W, H] = say.sheet, L = 15, F = 3.6, G = 5.2; let items, y;
        const open = () => { items = []; pages.push({ W, H, items }); y = 20; }, need = (h) => { if (y + h > H - 18) { open(); return true; } return false; };
        const wrap = (text, width, f, bold) => { const out = []; let cur = ""; for (let word of text.split(" ")) { while (wide(word, f, bold) > width) { let n = word.length; while (n > 1 && wide(word.slice(0, n), f, bold) > width) { n--; } if (cur) { out.push(cur); cur = ""; } out.push(word.slice(0, n)); word = word.slice(n); } const next = cur ? cur + " " + word : word; if (wide(next, f, bold) > width) { out.push(cur); cur = word; } else { cur = next; } } if (cur) { out.push(cur); } return out; };
        const head = () => { for (const [t, x] of [["Territory", L + 6], [say.count, 82], [say.posts || "", 101], ["List", 123]]) { items.push({ t, x, y, f: 3.2, b: true, fill: GREY }); } y += 2; items.push({ l: [[[L, y], [W - L, y]]], stroke: "#ccd3da", w: 0.25 }); y += 5; };
        open(); items.push({ t: say.list, x: L, y, f: 5.6, b: true, fill: INK }); y += 10; head();
        for (const q of P.rows) {
            const a = wrap((q.mark ? q.mark + " " : "") + q.t, 58, F), b = wrap(q.list, W - L - 123, F), n = Math.max(a.length, b.length); let first = true;
            for (let i = 0; i < n; i++) { if (need(G)) { head(); } if (first) { items.push({ p: [[[L, y - 3], [L + 3.6, y - 3], [L + 3.6, y + 0.6], [L, y + 0.6]]], fill: q.colour, stroke: LINE, w: 0.15 }, { t: String(q.n), x: 82, y, f: F, fill: INK }, { t: say.posts ? q.posts.toLocaleString("en-GB") : "", x: 101, y, f: F, fill: INK }); first = false; } if (a[i]) { items.push({ t: a[i], x: L + 6, y, f: F, fill: INK }); } if (b[i]) { items.push({ t: b[i], x: 123, y, f: F, fill: INK }); } y += G; }
            items.push({ l: [[[L, y - 2.6], [W - L, y - 2.6]]], stroke: "#ccd3da", w: 0.15 }); y += 1.8;
        }
        if (P.notes.length) { need(24); y += 6; items.push({ t: "Check of your list", x: L, y, f: 4.6, b: true, fill: INK }); y += 7; for (const n of P.notes) { for (const [i, v] of wrap(n + (/[.!?]$/.test(n) ? "" : "."), W - 2 * L - 4, F).entries()) { need(G); if (!i) { items.push({ t: "•", x: L, y, f: F, fill: INK }); } items.push({ t: v, x: L + 4, y, f: F, fill: INK }); y += G; } y += 1; } }
        need(14); y += 5; for (const v of wrap(say.credit, W - 2 * L, 2.6)) { items.push({ t: v, x: L, y, f: 2.6, fill: GREY }); y += 3.8; }
        return pages;
    }

    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), n2 = (v) => String(Math.round(v * 100) / 100);
    /* mark: a text across the map for the version before payment. */
    function svg(P, mark) {
        const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${P.W}mm" height="${P.H}mm" viewBox="0 0 ${P.W} ${P.H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc(P.title)}"><rect width="${P.W}" height="${P.H}" fill="#ffffff"/>`]; let open = false, clips = 0;
        for (const q of P.items) {
            if (q.g) { if (open) { o.push("</g>"); } open = true; if (q.clip) { const [x, y, w, h] = q.clip; clips++; o.push(`<clipPath id="frame${clips}"><rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"/></clipPath>`); } o.push(`<g id="${q.g}"${q.clip ? ` clip-path="url(#frame${clips})"` : ""}>`); }
            else if (q.p) { o.push(`<path${q.id ? ` id="${q.id}"` : ""} fill="${q.fill}" fill-rule="evenodd" stroke="${q.stroke}" stroke-width="${n2(q.w)}" stroke-linejoin="round" d="${q.p.map((r) => "M" + r.map((c) => n2(c[0]) + " " + n2(c[1])).join("L") + "Z").join("")}">${q.name ? `<title>${esc(q.name)}</title>` : ""}</path>`); }
            else if (q.l) { o.push(`<path fill="none" stroke="${q.stroke}" stroke-width="${n2(q.w)}" stroke-linejoin="round" stroke-linecap="round" d="${q.l.map((r) => "M" + r.map((c) => n2(c[0]) + " " + n2(c[1])).join("L")).join("")}"/>`); }
            else { o.push(`<text x="${n2(q.x)}" y="${n2(q.y)}" font-size="${n2(q.f)}"${q.b ? ' font-weight="bold"' : ""}${q.mid ? ' text-anchor="middle"' : ""} fill="${q.fill}"${q.halo ? ` stroke="#ffffff" stroke-width="${n2(q.halo)}" stroke-linejoin="round" paint-order="stroke"` : ""}>${esc(q.t)}</text>`); }
        }
        if (open) { o.push("</g>"); }
        if (mark) { const f = Math.min(P.W, P.H) / 9; o.push(`<g fill="${INK}" opacity=".16" font-weight="bold" text-anchor="middle" font-size="${n2(f)}">`); for (const [x, y] of [[0.3, 0.3], [0.68, 0.45], [0.32, 0.62], [0.68, 0.8]]) { o.push(`<text transform="translate(${n2(P.W * x)} ${n2(P.H * y)}) rotate(-30)">${esc(mark)}</text>`); } o.push("</g>"); }
        return o.join("") + "</svg>";
    }
    /* Whether the fonts that every PDF program has can write all names. */
    const writes = (P) => P.texts.every((t) => [...t].every(byte));
    const PT = 72 / 25.4;
    function ops(q) { // one page as PDF drawing commands; the axes are turned so that y grows down as in SVG
        const o = [`${PT.toFixed(6)} 0 0 ${(-PT).toFixed(6)} 0 ${(q.H * PT).toFixed(3)} cm 1 j 1 J`], col = (c, s) => rgb(c).map((v) => v.toFixed(3)).join(" ") + (s ? " RG" : " rg"); let clip = false;
        for (const i of q.items) {
            if (i.g) { if (clip) { o.push("Q"); } clip = Boolean(i.clip); if (clip) { o.push(`q ${i.clip.map(n2).join(" ")} re W n`); } }
            else if (i.p) { o.push(`${col(i.fill)} ${col(i.stroke, 1)} ${n2(i.w)} w`); for (const r of i.p) { o.push(r.map((c, j) => `${n2(c[0])} ${n2(c[1])} ${j ? "l" : "m"}`).join(" ") + " h"); } o.push("B*"); }
            else if (i.l) { o.push(`${col(i.stroke, 1)} ${n2(i.w)} w`); for (const r of i.l) { o.push(r.map((c, j) => `${n2(c[0])} ${n2(c[1])} ${j ? "l" : "m"}`).join(" ")); } o.push("S"); }
            else {
                const hex = [...i.t].map((c) => (byte(c) || 63).toString(16).padStart(2, "0")).join(""), x = i.mid ? i.x - wide(i.t, i.f, i.b) / 2 : i.x, show = `1 0 0 -1 ${x.toFixed(3)} ${i.y.toFixed(3)} Tm <${hex}> Tj`;
                o.push(`BT /${i.b ? "B" : "R"} ${i.f.toFixed(3)} Tf ${i.halo ? `1 1 1 RG ${n2(i.halo)} w 1 Tr ${show} ` : ""}${col(i.fill)} 0 Tr ${show} ET`);
            }
        }
        if (clip) { o.push("Q"); } return o.join("\n");
    }
    const pack = async (text) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
    /* picture: {jpeg, w, h} replaces the drawn map page when a name has letters that the PDF fonts do not have. */
    async function pdf(P, pictures) {
        const pages = pictures ? pictures : [P, ...listed(P)], chunks = [], at = []; let size = 0; const put = (v) => { const b = typeof v === "string" ? Uint8Array.from(v, (c) => c.charCodeAt(0) & 255) : v; chunks.push(b); size += b.length; }, obj = (n, head, body) => { at[n] = size; put(`${n} 0 obj\n${head}`); if (body) { put("\nstream\n"); put(body); put("\nendstream"); } put("\nendobj\n"); };
        put("%PDF-1.5\n%\xe2\xe3\xcf\xd3\n"); const kid = (i) => 6 + i * 3, utf = "FEFF" + [...P.title].flatMap((c) => c.split("")).map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
        obj(1, "<</Type/Catalog/Pages 2 0 R>>"); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => kid(i) + " 0 R").join(" ")}]>>`);
        obj(3, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>"); obj(4, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>"); obj(5, `<</Title<${utf}>/Creator(geoteam.app)>>`);
        for (const [i, q] of pages.entries()) {
            const n = kid(i), w = (q.W * PT).toFixed(2), h = (q.H * PT).toFixed(2), body = await pack(q.jpeg ? `${w} 0 0 ${h} 0 0 cm /I Do` : ops(q));
            obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${n + 1} 0 R/Resources<<${q.jpeg ? `/XObject<</I ${n + 2} 0 R>>` : "/Font<</R 3 0 R/B 4 0 R>>"}>>>>`); obj(n + 1, `<</Length ${body.length}/Filter/FlateDecode>>`, body);
            if (q.jpeg) { obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${q.w}/Height ${q.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${q.jpeg.length}>>`, q.jpeg); } else { obj(n + 2, "null"); }
        }
        const start = size, count = 6 + pages.length * 3; put(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => String(at[i + 1]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${count}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${start}\n%%EOF\n`);
        return new Blob(chunks, { type: "application/pdf" });
    }
    return { SIZES, finder, land, plan, listed, svg, pdf, writes, wide };
})();
if (typeof module !== "undefined") { module.exports = FINISH; }
