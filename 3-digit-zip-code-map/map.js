"use strict";
/* Drawing and reading of the 3-digit ZIP map. Used by the page and by tools/zip3-pages.mjs, which writes the files. */
const ZIP3 = (() => {
    const SEQ = { 1: ["#338ced"], 2: ["#84b9f3", "#1b64be"], 3: ["#9dc8f7", "#338ced", "#0f4a96"], 4: ["#cce3fd", "#84b9f3", "#257de0", "#0f4a96"], 5: ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"] };
    const NONE = "#e6e9ed";
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const dark = (hex) => { const c = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.3; };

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

    /* Reads pasted text: one ZIP code per line, with or without a number. Nothing is guessed: lines that do not fit are returned. */
    function number(s) {
        s = s.trim(); const neg = /^\(.*\)$|^[-\u2212]|^[$€£][-\u2212]/.test(s);
        s = s.replace(/[()$€£%\s\u00a0"\u2212+-]/g, "");
        if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) { s = s.replace(/,/g, ""); }
        return /^(\d+\.?\d*|\.\d+)$/.test(s) ? (neg ? -1 : 1) * parseFloat(s) : null;
    }
    function read(m, text) {
        const lines = text.split(/\r?\n/).map((l, i) => ({ n: i + 1, l: l.trim() })).filter((e) => e.l);
        const rows = lines.map(({ n, l }) => {
            const at = l.includes("\t") ? l.indexOf("\t") : l.search(/[;,]/) >= 0 ? l.search(/[;,]/) : l.search(/\s/);
            return { n, line: l, zip: (at < 0 ? l : l.slice(0, at)).replace(/^["']|["']$/g, "").trim(), val: at < 0 ? "" : l.slice(at + 1).trim() };
        });
        if (rows.length && !/\d/.test(rows[0].zip)) { rows.shift(); } // heading
        const short = rows.length > 0 && rows.every((r) => !/\d{4}/.test(r.zip)), counted = rows.every((r) => !r.val), sums = {}, bad = [];
        let used = 0, total = 0;
        for (const r of rows) {
            const c = short ? /^(\d{1,3})$/.exec(r.zip) : /^(\d{4,5})(?:[-\s]*\d{4})?-?$/.exec(r.zip), id = c && (short ? c[1].padStart(3, "0") : c[1].padStart(5, "0").slice(0, 3)), v = counted ? 1 : number(r.val);
            if (!id) { bad.push([r.n, r.line, "not a US ZIP code"]); } else if (!m.by[id]) { bad.push([r.n, r.line, "this ZIP code is not on the map"]); } else if (v === null) { bad.push([r.n, r.line, "no number"]); } else { sums[id] = (sums[id] || 0) + v; used++; total += v; }
        }
        return { sums, bad, used, total, counted, rows: rows.length };
    }
    const show = (v) => v.toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
    function classes(sums) {
        const ids = Object.keys(sums), v = ids.map((i) => sums[i]).sort((a, b) => a - b), n = Math.min(5, new Set(v).size); let b = [];
        for (let i = 1; i < n; i++) { b.push(v[Math.floor((v.length * i) / n)]); }
        b = b.filter((x, i) => x > v[0] && (!i || x > b[i - 1]));
        const col = SEQ[b.length + 1], fill = {};
        for (const id of ids) { let i = 0; while (i < b.length && sums[id] >= b[i]) { i++; } fill[id] = col[i]; }
        return { fill, legend: ids.length ? [...col.map((c, i) => [c, !b.length ? show(v[0]) : !i ? "Under " + show(b[0]) : i === b.length ? show(b[i - 1]) + " or more" : show(b[i - 1]) + " to " + show(b[i])]), [NONE, "No data"]] : [] };
    }

    /* view: [x, y, w, h] in map units; px: width on screen, which limits the text size. */
    function svg(m, { labels = false, fill = null, legend = [], view = null, px = m.w, plain = "#d0d8e1", ids = false, title = "" } = {}) {
        const v = view || [0, 0, m.w, m.h], k = px / v[2], u = 1 / k, foot = legend.length ? 34 * u : 0, cap = 13 * u, step = Math.min(170, (px - 20) / Math.max(1, legend.length)) * u;
        const inside = (r) => r.box[2] > v[0] && r.box[0] < v[0] + v[2] && r.box[3] > v[1] && r.box[1] < v[1] + v[3], list = m.f.filter(inside), of = (r) => (fill ? fill[r.i] || NONE : plain);
        const paths = list.map((r) => `<path ${ids ? `id="zip-${r.i}"` : `data-z="${r.i}"`} d="${r.d}" fill="${of(r)}">${ids ? `<title>${esc(r.n)}</title>` : ""}</path>`).join("");
        const text = labels ? list.filter((r) => r.c).map((r) => { const f = Math.min(r.c[2], cap); return `<text x="${r.c[0]}" y="${(r.c[1] + f * 0.36).toFixed(2)}" font-size="${+f.toFixed(2)}"${dark(of(r)) ? ' fill="#fff"' : ""}>${r.i}</text>`; }).join("") : "";
        const leg = legend.map(([c, t], i) => `<rect x="${v[0] + (10 * u + i * step)}" y="${v[1] + v[3] + 10 * u}" width="${14 * u}" height="${14 * u}" fill="${c}" stroke="#bdbdbd" stroke-width="${u}"/><text x="${v[0] + 30 * u + i * step}" y="${v[1] + v[3] + 21.5 * u}" font-size="${12 * u}">${esc(t)}</text>`).join("");
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v[0]} ${v[1]} ${v[2]} ${+(v[3] + foot).toFixed(3)}" role="img" aria-label="${esc(title || "Map of US 3-digit ZIP code areas")}" font-family="Arial, Helvetica, sans-serif"><g fill="${fill ? NONE : plain}"><path d="${m.st.map((r) => r.d).join("")}"/></g><g stroke="#fff" stroke-width="${(0.5 * u).toFixed(3)}" stroke-linejoin="round">${paths}</g><path d="${m.st.map((r) => r.d).join("")}" fill="none" stroke="#4a5560" stroke-width="${u.toFixed(3)}" stroke-linejoin="round" pointer-events="none"/>${text ? `<g fill="#1d2126" text-anchor="middle" pointer-events="none">${text}</g>` : ""}${leg ? `<rect x="${v[0]}" y="${v[1] + v[3]}" width="${v[2]}" height="${foot * 1.5}" fill="#fff"/><g fill="#1d2126">${leg}</g>` : ""}</svg>`;
    }
    function viewOf(m, state) {
        const s = m.st.find((r) => r.i === state);
        if (!s) { return null; }
        let [x, y, X, Y] = s.box; const pad = Math.max(X - x, Y - y) * 0.05; x -= pad; y -= pad; X += pad; Y += pad;
        let w = X - x, h = Y - y; const ratio = m.w / m.h; // same frame as the whole map
        if (w / h < ratio) { x -= (h * ratio - w) / 2; w = h * ratio; } else { y -= (w / ratio - h) / 2; h = w / ratio; }
        return [x, y, w, h].map((n) => Math.round(n * 1000) / 1000);
    }
    return { decode, read, classes, svg, viewOf, show, esc };
})();
if (typeof module !== "undefined") { module.exports = ZIP3; }
