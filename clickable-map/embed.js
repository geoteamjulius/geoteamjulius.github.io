"use strict";
// Turns the neutral description from core.js into code for any website, and reads that code back.
const EMBED = (() => {
    const CSS = ".region-map{display:block;width:100%;height:auto}.region-map a{cursor:pointer;transition:opacity .2s}.region-map a:hover,.region-map a:focus-visible{opacity:.7}.region-map a:focus-visible path{stroke:#000;stroke-width:2}.region-map text{pointer-events:none}";
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    /** Subpaths of "M x y l dx dy ... z" as lists of points. */
    const rings = (d) => d.split("M").slice(1).map((part) => {
        const n = part.match(/-?\d*\.?\d+/g).map(Number), out = [[n[0], n[1]]];
        for (let i = 2; i + 1 < n.length; i += 2) { const p = out[out.length - 1]; out.push([p[0] + n[i], p[1] + n[i + 1]]); }
        return out;
    });
    const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

    /** The point in a region where a label of the given proportions has most room. Room 1 = a circle around the label's half height. */
    function spot(d, halfW, halfH) {
        const all = rings(d).map((r) => r.map(([x, y]) => [x / halfW, y / halfH])), main = all.reduce((a, b) => (area(b) > area(a) ? b : a));
        const xs = main.map((p) => p[0]), ys = main.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
        const edges = all.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]]));
        const room = (x, y) => {
            let inside = false, min = Infinity;
            for (const [[ax, ay], [bx, by]] of edges) {
                if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) { inside = !inside; }
                const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
                min = Math.min(min, Math.hypot(ax + t * dx - x, ay + t * dy - y));
            }
            return inside ? min : -min;
        };
        let best = { x: 0, y: 0, room: -Infinity };
        const scan = (cx, cy, sw, sh, n) => { for (let i = 0; i <= n; i++) { for (let j = 0; j <= n; j++) { const x = cx + sw * (i / n - 0.5), y = cy + sh * (j / n - 0.5), r = room(x, y); if (r > best.room) { best = { x, y, room: r }; } } } };
        scan(x0 + w / 2, y0 + h / 2, w, h, 16); scan(best.x, best.y, w / 8, h / 8, 8);
        return { x: best.x * halfW, y: best.y * halfH, room: best.room };
    }

    const dark = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 < 140; };
    const cache = new Map();
    /** Codes for the regions where they fit. */
    function labels(map) {
        if (!cache.has(map.key)) {
            const size = Math.round(map.w / 75);
            cache.set(map.key, map.regions.flatMap((r) => {
                const code = r.id.replace(/^[A-Z]{2}-/, ""), p = spot(r.d, code.length * size * 0.33, size * 0.42);
                return p.room >= 1.1 ? [{ id: r.id, code, size, x: +p.x.toFixed(1), y: +p.y.toFixed(1) }] : [];
            }));
        }
        return cache.get(map.key);
    }

    /** The whole map as a description, with the optional codes on top. */
    function tree(map, cfg) {
        const svg = RM.describe(map, cfg);
        svg.attrs = { xmlns: "http://www.w3.org/2000/svg", class: "region-map", ...svg.attrs };
        if (cfg.codes) {
            svg.attrs["data-codes"] = "1";
            const size = String(Math.round(map.w / 75));
            svg.kids.push({ tag: "g", attrs: { "aria-hidden": "true", stroke: "none", "font-family": "sans-serif", "font-size": size, "text-anchor": "middle", "dominant-baseline": "central" }, kids: labels(map).map((l) => {
                const row = cfg.rows[l.id] || {}, back = row.color || (row.url ? cfg.linked : cfg.fill);
                return { tag: "text", attrs: { x: String(l.x), y: String(l.y), fill: dark(back) ? "#fff" : "#222" }, text: l.code, kids: [] };
            }) });
        }
        return svg;
    }

    const write = (n) => `<${n.tag}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("")}>${n.text === undefined ? "" : esc(n.text)}${n.kids.map(write).join("")}</${n.tag}>`;
    /** The picture alone, for a file. */
    const svg = (map, cfg) => write(tree(map, cfg));
    // Style first and the SVG on one line: WordPress' classic editor puts <p> around line breaks and <style>, which would cut the map in pieces.
    const html = (map, cfg) => `<style>${CSS}</style>\n${svg(map, cfg)}`;

    /** Settings from code made here. Nothing in the pasted code runs, and only known values are taken. */
    function read(code) {
        const svg = new DOMParser().parseFromString(code, "text/html").querySelector("svg[data-region-map]");
        if (!svg) { return null; }
        const hex = (e, k, or) => { const v = e.getAttribute(k) || ""; return RM.HEX.test(v) ? v.toLowerCase() : or; };
        const cfg = { key: svg.getAttribute("data-region-map"), fill: hex(svg, "data-fill", "#d9dee5"), linked: hex(svg, "data-linked", "#338ced"), border: hex(svg, "stroke", "#ffffff"), newTab: svg.getAttribute("data-new-tab") === "1", codes: svg.getAttribute("data-codes") === "1", rows: {} };
        svg.querySelectorAll("path[data-region]").forEach((p) => {
            const a = p.closest("a"), row = { url: (a && RM.cleanUrl(a.getAttribute("href") || "")) || "", text: p.getAttribute("data-text") || "", color: hex(p, "data-color", "") };
            if (row.url || row.text || row.color) { cfg.rows[p.getAttribute("data-region")] = row; }
        });
        return cfg;
    }
    return { tree, html, svg, read, labels };
})();
