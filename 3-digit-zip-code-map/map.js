"use strict";
/* Drawing and reading of the 3-digit ZIP map and, with uk-postcode-map/uk.js, of the UK postcode maps. Used by the pages and by tools/zip3-pages.mjs and tools/uk-pages.mjs, which write the files. */
const ZIP3 = (() => {
    const SEQ = { 1: ["#338ced"], 2: ["#84b9f3", "#1b64be"], 3: ["#9dc8f7", "#338ced", "#0f4a96"], 4: ["#cce3fd", "#84b9f3", "#1e6fce", "#0f4a96"], 5: ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"] };
    const NONE = "#e6e9ed";
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const dark = (hex) => { const c = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.2; }; // the text color with more contrast

    function decode(m) {
        const arcs = m.arcs.map((a) => { let x = 0, y = 0; const p = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push([Math.round((x * m.s[0] + m.t[0]) * 100) / 100, Math.round((y * m.s[1] + m.t[1]) * 100) / 100]); } return p; });
        for (const r of m.f.concat(m.st)) {
            r.d = ""; r.box = [1e9, 1e9, -1e9, -1e9]; r.polys = [];
            for (const poly of r.p) {
                const rings = poly.map((ring) => { let pts = []; for (const i of ring) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; pts = pts.concat(pts.length ? a.slice(1) : a); } r.d += "M" + pts.slice(0, -1).join("L") + "Z"; return pts; });
                for (const [x, y] of rings[0]) { r.box = [Math.min(r.box[0], x), Math.min(r.box[1], y), Math.max(r.box[2], x), Math.max(r.box[3], y)]; }
                r.polys.push(rings);
            }
        }
        m.by = Object.fromEntries(m.f.map((r) => [r.i, r]));
        return m;
    }

    /* Reads pasted text: one ZIP code per line, with or without one number. Nothing is guessed: lines that do not fit are returned with the reason. */
    const GAP = "[ \u00a0\u202f]", US_ONLY = /^\d{1,3}(,\d{3})+\.\d+$|^\d*\.(\d{1,2}|\d{4,})$|^0\.\d+$/, EU_ONLY = /^\d{1,3}(\.\d{3})+,\d+$|^\d{1,3}(\.\d{3}){2,}$|^\d+,(\d{1,2}|\d{4,})$|^0,\d+$/;
    const THREE = /^[1-9]\d{0,2}\.\d{3}$/; // "1.234": a decimal in the US, a thousand in much of Europe
    function bare(s) { // sign and digits without currency or percent signs; null when something else is in the way
        const m = /^(\()?([-\u2212+])?\s*(?:US|CA|A)?[$€£]?\s*([-\u2212])?([\d.,\u00a0\u202f ]*\d)\s*[$€£%]?(\))?$/.exec(s.trim());
        return m && Boolean(m[1]) === Boolean(m[5]) ? { neg: Boolean(m[1]) || /[-\u2212]/.test((m[2] || "") + (m[3] || "")), t: m[4] } : null;
    }
    function number(s, eu) {
        const b = bare(s); let t = b && b.t;
        if (!b) { return null; }
        if (new RegExp(`^[1-9]\\d{0,2}(${GAP}\\d{3})+([.,]\\d+)?$`).test(t)) { t = t.replace(new RegExp(GAP, "g"), ""); }
        if (eu) { t = t.replace(/[.,]/g, (c) => (c === "." ? "," : ".")); }
        if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) { t = t.replace(/,/g, ""); }
        return /^(\d+(\.\d+)?|\.\d+)$/.test(t) ? (b.neg ? -1 : 1) * parseFloat(t) : null;
    }
    function cells(l) {
        const sep = l.includes("\t") ? "\t" : l.includes(";") ? ";" : l.includes(",") ? "," : null, out = [];
        if (!sep) { return l.split(/\s+/); }
        let cell = "", quoted = false;
        for (const c of l) { if (c === '"') { quoted = !quoted; } else if (c === sep && !quoted) { out.push(cell); cell = ""; } else { cell += c; } }
        return [...out, cell].map((c) => c.trim());
    }
    const numeric = (s) => number(s) !== null || number(s, true) !== null;
    /* US ZIP codes. Another kind of code brings its own three functions: split a line, tell a heading, and find {id} or {why}. */
    const US = {
        cells(line) { // "10001 5,400": here the comma belongs to the number and does not split the line
            const c = /^(\d{3,5}(?:-\d{4})?)\s+(\S.*)$/.exec(line);
            return c && !/[\t;]/.test(line) && c[2].includes(",") && numeric(c[2]) ? [c[1], c[2]] : cells(line);
        },
        heading: (zip) => !/\d/.test(zip),
        place(m, rows) {
            const short = rows.length > 0 && rows.every((r) => !/\d{4}/.test(r.zip));
            return (r) => {
                const c = short ? /^(\d{1,3})$/.exec(r.zip) : /^(\d{4,5})(?:[-\s]*\d{4})?-?$/.exec(r.zip), five = c && c[1].padStart(short ? 3 : 5, "0"), id = c && five.slice(0, 3);
                return /^\d{5} \d{4}(,\d+)?$/.test(r.line) ? { why: "a ZIP+4 code or a number? Put a tab or a semicolon between them" } : !id ? { why: "not a US ZIP code" } : !m.by[id] || five === "96799" ? { why: "this ZIP code is not on the map" } : { id };
            };
        },
        columns: "more than one column after the ZIP code", wrong: "not a US ZIP code",
    };
    function read(m, text, kind = US) {
        const rows = text.split(/\r?\n/).map((l, i) => ({ n: i + 1, line: l.trim() })).filter((e) => e.line);
        for (const r of rows) { const [zip, ...rest] = kind.cells(r.line); r.zip = zip.replace(/^'/, ""); r.vals = rest.filter(Boolean); }
        const head = rows.length && kind.heading(rows[0].zip) && rows[0].vals.every((v) => number(v) === null) && (/[\t;,]/.test(rows[0].line) || !/\d/.test(rows[0].line)) ? rows.shift() : null;
        const plain = rows.filter((r) => r.vals.length === 1).map((r) => (bare(r.vals[0]) || { t: "" }).t), eu = plain.some((t) => EU_ONLY.test(t)), mixed = eu && plain.some((t) => US_ONLY.test(t));
        const place = kind.place(m, rows), sums = {}, bad = [];
        for (const r of rows) { r.at = place(r); }
        // A list of codes without numbers. One wrong line with a space in it ("not given") does not make a second column.
        const good = (r) => Boolean(r.at.id || r.at.out), alone = (r) => !r.vals.length || (!/[\t;,]/.test(r.line) && !(good(r) && r.vals.some(numeric)));
        const counted = rows.every((r) => !r.vals.length) || (rows.every(alone) && rows.some((r) => good(r) && !r.vals.length));
        let used = 0, total = 0, three = "", out = 0;
        for (const r of rows) {
            const at = r.at, id = at.id, t = r.vals.length === 1 ? (bare(r.vals[0]) || { t: "" }).t : "";
            const v = counted ? 1 : r.vals.length === 1 && !(mixed && /[.,]/.test(t)) ? number(r.vals[0], eu) : null;
            if (at.out) { out++; continue; } // a good code in a part of the country that this map does not show
            const why = at.why ? at.why : counted ? (r.vals.length ? kind.wrong : "") : r.vals.length > 1 ? kind.columns : v === null ? (mixed && t ? "1.234,5 and 1,234.5 are mixed in this list" : "no number") : "";
            if (why) { bad.push([r.n, r.line, why]); continue; }
            if (!eu && !three && THREE.test(t)) { three = t; }
            sums[id] = (sums[id] || 0) + v; used++; total += v;
        }
        for (const id in sums) { sums[id] = +sums[id].toPrecision(12); } // 0.1 + 0.2 is 0.3
        const note = head && counted ? `Line ${head.n} was read as a heading.` : three ? `${three} was read as a decimal number. If you mean ${three.replace(".", "")}, remove the dots.` : eu && !mixed ? "Numbers were read the European way: 1.234,5 is 1,234.5." : "";
        return { sums, bad, used, total: +total.toPrecision(12), out, counted, note, rows: rows.length };
    }
    const show = (v, digits) => v.toLocaleString("en-US", { maximumFractionDigits: digits === undefined ? (Math.abs(v) >= 100 ? 0 : 2) : digits });
    function classes(sums) {
        const ids = Object.keys(sums), v = ids.map((i) => sums[i]).sort((a, b) => a - b), n = Math.min(5, new Set(v).size); let b = [];
        for (let i = 1; i < n; i++) { b.push(v[Math.floor((v.length * i) / n)]); }
        const up = v.find((x) => x > v[0]); // many areas with the same lowest value: the next value starts the second step
        b = b.map((x) => (x > v[0] ? x : up)).filter((x, i, a) => !i || x > a[i - 1]);
        const col = SEQ[b.length + 1], fill = {}, marks = [...new Set([v[0], ...b])].filter((x) => x !== undefined);
        // More decimals only when rounding would blur the limits: at most a twentieth of the smallest step between them.
        const gap = Math.min(...marks.map((x, i) => (i ? x - marks[i - 1] : Math.abs(x) || Infinity))), clear = (d) => marks.every((x) => Math.abs(x - +x.toFixed(d === undefined ? (Math.abs(x) >= 100 ? 0 : 2) : d)) <= gap / 20);
        const digits = [undefined, 1, 2, 3, 4, 5, 6, 7, 8].find((d, i) => i === 8 || clear(d)), out = (x) => show(x, digits);
        for (const id of ids) { let i = 0; while (i < b.length && sums[id] >= b[i]) { i++; } fill[id] = col[i]; }
        return { fill, show: out, legend: ids.length ? [...col.map((c, i) => [c, !b.length ? out(v[0]) : !i ? "Under " + out(b[0]) : i === b.length ? out(b[i - 1]) + " or more" : out(b[i - 1]) + " to " + out(b[i])]), [NONE, "No data"]] : [] };
    }

    /* Labels of at least `min` pixels: a small one grows over the borders of its area, moves a little when it would touch another one, and is left out when there is no room. */
    function place(list, min, k, cap, v) {
        const done = [], out = {}, wide = (t) => [...t].reduce((n, c) => n + (/\d/.test(c) ? 0.56 : c === "W" || c === "M" ? 0.92 : c === "I" ? 0.3 : 0.7), 0.15), free = (b) => b[0] >= v[0] && b[2] <= v[0] + v[2] && b[1] >= v[1] && b[3] <= v[1] + v[3] && !done.some((d) => b[0] < d[2] && b[2] > d[0] && b[1] < d[3] && b[3] > d[1]);
        const steps = [0, 1, 2, 3, 4].flatMap((y) => [0, 1, 2, 3, 4].flatMap((x) => [[x, y], [-x, y], [x, -y], [-x, -y]])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
        for (const r of list.filter((r) => r.c).sort((a, b) => b.c[2] - a.c[2])) {
            const own = Math.min(r.c[2], cap), sizes = own * k >= min ? [own] : [min / k, (min * 0.89) / k, (min * 0.78) / k].filter((f) => f > own).concat(own * k >= 6 ? own : []);
            search: for (const f of sizes) {
                const w = wide(r.i) * f, h = 0.98 * f;
                for (const [i, j] of steps) { const x = r.c[0] + (i * w) / 9, y = r.c[1] + (j * h) / 9, b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (free(b)) { done.push(b); out[r.i] = [x, y, f, f > own]; break search; } }
            }
        }
        return out;
    }
    /* view: [x, y, w, h] in map units; px: width on screen, which limits the text size. */
    function svg(m, { labels = false, fill = null, legend = [], view = null, px = m.w, plain = "#d0d8e1", ids = false, prefix = "zip", credit = "", title = "", min = 0 } = {}) {
        const v = view || [0, 0, m.w, m.h], k = px / v[2], u = 1 / k, cap = 13 * u, need = 44 + 6.8 * Math.max(0, ...legend.map((l) => l[1].length)), cols = Math.max(1, Math.min(legend.length, Math.floor((px - 10) / need))), step = Math.min(170, Math.max(need, (px - 20) / cols)) * u, foot = legend.length ? (12 + 22 * Math.ceil(legend.length / cols)) * u : 0, by = !credit ? [] : px < 760 ? credit.split(/(?<=, )(?=Royal|National)/) : [credit], line = by.length ? (4 + 10 * by.length) * u : 0;
        const inside = (r) => r.box[2] > v[0] && r.box[0] < v[0] + v[2] && r.box[3] > v[1] && r.box[1] < v[1] + v[3], list = m.f.filter(inside), of = (r) => (fill ? fill[r.i] || NONE : plain);
        const paths = list.map((r) => `<path ${ids ? `id="${prefix}-${r.i}"` : `data-z="${r.i}"`} d="${r.d}" fill="${of(r)}">${ids ? `<title>${esc(r.n)}</title>` : ""}</path>`).join("");
        const at = labels && min ? place(list, min, k, cap, v) : null;
        const text = labels ? list.filter((r) => (at ? at[r.i] : r.c)).map((r) => { const [x, y, f, big] = at ? at[r.i] : [r.c[0], r.c[1], Math.min(r.c[2], cap), false]; return `<text x="${at ? +x.toFixed(2) : x}" y="${(y + f * 0.36).toFixed(2)}" font-size="${+f.toFixed(2)}"${dark(of(r)) ? ' fill="#fff"' : ""}${big ? ` stroke="${of(r)}" stroke-width="${(2.5 * u).toFixed(2)}" stroke-linejoin="round" paint-order="stroke"` : ""}>${r.i}</text>`; }).join("") : "";
        const leg = legend.map(([c, t], i) => `<rect x="${v[0] + 10 * u + (i % cols) * step}" y="${v[1] + v[3] + (10 + 22 * Math.floor(i / cols)) * u}" width="${14 * u}" height="${14 * u}" fill="${c}" stroke="#bdbdbd" stroke-width="${u}"/><text x="${v[0] + 30 * u + (i % cols) * step}" y="${v[1] + v[3] + (21.5 + 22 * Math.floor(i / cols)) * u}" font-size="${12 * u}">${esc(t)}</text>`).join("");
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v[0]} ${v[1]} ${v[2]} ${+(v[3] + foot + line).toFixed(3)}" role="img" aria-label="${esc(title || "Map of US 3-digit ZIP code areas")}" font-family="Arial, Helvetica, sans-serif">${m.frames ? "" : `<g fill="${fill ? NONE : plain}"><path d="${m.st.map((r) => r.d).join("")}"/></g>`}<g stroke="#fff" stroke-width="${(0.5 * u).toFixed(3)}" stroke-linejoin="round">${paths}</g><path d="${m.st.map((r) => r.d).join("")}" fill="none" stroke="#4a5560" stroke-width="${u.toFixed(3)}" stroke-linejoin="round" pointer-events="none"/>${text ? `<g fill="#1d2126" text-anchor="middle" pointer-events="none">${text}</g>` : ""}${leg ? `<rect x="${v[0]}" y="${v[1] + v[3]}" width="${v[2]}" height="${foot * 1.5}" fill="#fff"/><g fill="#1d2126">${leg}</g>` : ""}${by.map((t, i) => `<text x="${v[0] + v[2] - 4 * u}" y="${v[1] + v[3] + foot + (9 + 10 * i) * u}" font-size="${8 * u}" fill="#59636e" text-anchor="end">${esc(t.trim())}</text>`).join("")}</svg>`;
    }
    function viewOf(m, state) {
        const s = m.st.find((r) => r.i === state);
        if (!s) { return null; }
        let [x, y, X, Y] = s.box; const pad = Math.max(X - x, Y - y) * 0.05; x -= pad; y -= pad; X += pad; Y += pad;
        let w = X - x, h = Y - y; const ratio = m.w / m.h; // same frame as the whole map
        if (w / h < ratio) { x -= (h * ratio - w) / 2; w = h * ratio; } else { y -= (w / ratio - h) / 2; h = w / ratio; }
        return [x, y, w, h].map((n) => Math.round(n * 1000) / 1000);
    }
    return { decode, read, cells, numeric, classes, svg, viewOf, show, esc };
})();
if (typeof module !== "undefined") { module.exports = ZIP3; }
