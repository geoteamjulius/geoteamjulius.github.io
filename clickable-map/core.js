// @ts-check
"use strict";
/**
 * Region Map core: builds native Webflow elements from a map and reads them back.
 * The published site gets plain SVG and links only: no script, no request to our servers.
 * @typedef {{id: string, name: string, alt?: string[], d: string}} Shape
 * @typedef {{key: string, title: string, noun: string, w: number, h: number, regions: Shape[]}} MapData
 * @typedef {{url: string, text: string, color: string}} Row
 * @typedef {{key: string, fill: string, linked: string, border: string, newTab: boolean, rows: Record<string, Row>}} Config
 * @typedef {{tag: string, attrs: Record<string, string>, text?: string, link?: boolean, kids: Node_[]}} Node_
 */
const RM = (() => {
    // The largest map (world, every country linked and named) needs 709. Webflow documents no limit.
    const MAX_ELEMENTS = Infinity, HEX = /^#[0-9a-f]{6}$/i;

    /** Only addresses a visitor can safely open; everything else (javascript:, data:) is refused. @param {string} raw */
    function cleanUrl(raw) {
        const s = raw.trim();
        if (!s) { return ""; }
        if (/[\s<>"]/.test(s)) { return null; }
        if (/^(https?:\/\/[^/]+|mailto:.+@.+|tel:[+\d])/i.test(s) || /^(\/(?!\/)|#|\?)/.test(s)) { return s; }
        if (/^[a-z][a-z\d+.-]*:/i.test(s)) { return null; }
        if (/^[^/?#]+\.(html?|xhtml|php\d?|aspx?|jsp|cfm|pdf|docx?|xlsx?|jpe?g|png|gif|svg|webp)([/?#]|$)/i.test(s)) { return null; } // "texas.html" is a page, not a site
        return /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(s) ? "https://" + s : null;
    }

    /** @param {string} s */
    const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

    /** @param {MapData} map @returns {Map<string, string>} */
    function lookup(map) {
        const out = new Map(), clash = new Set();
        const add = (/** @type {string} */ k, /** @type {string} */ id) => { const n = norm(k); if (!n) { return; } if (out.has(n) && out.get(n) !== id) { clash.add(n); } else { out.set(n, id); } };
        map.regions.forEach((r) => (r.alt || []).forEach((a) => add(a, r.id)));
        clash.forEach((n) => out.delete(n));
        // codes and names always win over alternative spellings
        map.regions.forEach((r) => { out.set(norm(r.id), r.id); });
        map.regions.forEach((r) => { out.set(norm(r.name), r.id); });
        return out;
    }

    /** A cell copied from a spreadsheet may hold a line break inside quotes: that is still one row. @param {string[]} lines @param {string} sep */
    function joinLines(lines, sep) {
        const out = /** @type {string[]} */ ([]), open = (/** @type {string} */ l) => { let q = false, cur = ""; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '"') { if (l[i + 1] === '"') { i++; } else { q = false; } } } else if (c === '"' && !cur.trim()) { q = true; cur = "x"; } else { cur = c === sep ? "" : cur + c; } } return q; };
        for (let i = 0; i < lines.length; i++) {
            let l = lines[i];
            if (l.includes('"') && open(l)) {
                let j = i + 1, at = -1;
                for (; j < lines.length; j++) { at = lines[j].replace(/""/g, "__").indexOf('"'); if (at >= 0) { break; } }
                const after = at >= 0 ? lines[j].slice(at + 1).replace(/^ +/, "") : "x", closes = !after || after[0] === sep;
                if (closes) { l = lines.slice(i, j + 1).join(" "); i = j; if (open(l)) { lines[j] = l; i = j - 1; continue; } }
            }
            out.push(l);
        }
        return out;
    }

    /** One pasted line = region, link, hover text, color (tab, semicolon or comma separated; "quotes" allowed). @param {string} text */
    function parseRows(text) {
        const lines = text.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim());
        // "," or ";": the one that comes first in most lines, so that a semicolon in one hover text changes nothing
        const semi = lines.filter((l) => /^[^,;"]*(?:"[^"]*"[^,;"]*)*;/.test(l)).length, sep = lines.some((l) => l.includes("\t")) ? "\t" : semi * 2 >= lines.length && semi ? ";" : ",";
        return joinLines(lines, sep).map((line) => {
            const cells = []; let cur = "", q = false;
            for (let i = 0; i < line.length; i++) {
                const c = line[i];
                if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else { q = false; } } else { cur += c; } }
                else if (c === '"' && !cur.trim()) { q = true; cur = ""; }
                else if (c === sep) { cells.push(cur.trim()); cur = ""; } else { cur += c; }
            }
            cells.push(cur.trim());
            return cells;
        });
    }

    /** @param {MapData} map @param {string} text */
    function importRows(map, text) {
        const find = lookup(map), problems = /** @type {string[]} */ ([]), rows = /** @type {Record<string, Row>} */ ({});
        parseRows(text).forEach((c, i) => {
            const id = find.get(norm(c[0]));
            if (!id) { if (i || !/^(region|state|country|province|name|county|department)s?$/i.test(c[0])) { problems.push(`Line ${i + 1}: "${c[0]}" is not on this map`); } return; }
            const url = cleanUrl(c[1] || ""), color = (c[3] || "").toLowerCase();
            if (url === null) { problems.push(`Line ${i + 1}: "${c[1]}" is not a usable link, so this line was skipped. Use a full address, or one that starts with / or #`); return; }
            if (color && !HEX.test(color)) { problems.push(`Line ${i + 1}: color "${c[3]}" should look like #1b64be`); }
            if (rows[id]) { problems.push(`Line ${i + 1}: ${c[0]} appears twice, the last one is used`); }
            rows[id] = { url, text: c[2] || "", color: HEX.test(color) ? color : "" };
        });
        return { rows, problems };
    }

    /**
     * A neutral description of the SVG. Used for the preview, the tests and the Webflow elements alike.
     * @param {MapData} map @param {Config} cfg @returns {Node_}
     */
    function describe(map, cfg) {
        const rowOf = (/** @type {Shape} */ r) => cfg.rows[r.id] || { url: "", text: "", color: "" };
        const linked = map.regions.filter((r) => rowOf(r).url).length;
        // Hover names cost one element each; very large maps keep them as accessible labels only.
        const titles = 1 + map.regions.length * 2 + linked <= MAX_ELEMENTS;
        const kids = map.regions.map((r) => {
            const row = rowOf(r), label = row.text || r.name;
            /** @type {Node_} */
            const path = { tag: "path", attrs: { d: r.d, fill: row.color || (row.url ? cfg.linked : cfg.fill), "data-region": r.id }, kids: titles ? [{ tag: "title", attrs: {}, text: label, kids: [] }] : [] };
            if (row.text) { path.attrs["data-text"] = row.text; }
            if (row.color) { path.attrs["data-color"] = row.color; }
            if (!row.url) { return path; }
            /** @type {Record<string, string>} */
            const a = { href: row.url, "aria-label": label };
            if (cfg.newTab) { a.target = "_blank"; a.rel = "noopener"; }
            return /** @type {Node_} */ ({ tag: "a", attrs: a, link: true, kids: [path] });
        });
        return {
            tag: "svg", kids,
            attrs: {
                viewBox: `0 0 ${map.w} ${map.h}`, role: linked ? "group" : "img", "aria-label": `Map: ${map.title}`, stroke: cfg.border, "stroke-width": "1", "stroke-linejoin": "round",
                "data-region-map": map.key, "data-fill": cfg.fill, "data-linked": cfg.linked, "data-new-tab": cfg.newTab ? "1" : "0",
            },
        };
    }

    /** @param {Node_} n @returns {number} */
    const count = (n) => 1 + n.kids.reduce((s, k) => s + count(k), 0);

    /** Two small shared classes. Colors are attributes, so several maps on one site never repaint each other. @param {WebflowApi} api */
    async function styles(api) {
        const make = async (/** @type {string} */ name, /** @type {Record<string, string>} */ base, /** @type {Record<string, string>|null} */ hover) => {
            const old = await api.getStyleByName(name);
            if (old) { return old; } // the designer may have changed it: leave it alone
            const s = await api.createStyle(name);
            await s.setProperties(base);
            if (hover) { await s.setProperties(hover, { pseudo: "hover" }); }
            return s;
        };
        return {
            svg: await make("region-map", { display: "block", width: "100%", height: "auto" }, null),
            link: await make("region-map-link", { cursor: "pointer", "transition-property": "opacity", "transition-duration": "200ms" }, { opacity: "0.7" }),
        };
    }

    /** @param {WebflowApi} api @param {Node_} tree */
    async function toBuilder(api, tree) {
        const css = await styles(api), DOM = api.elementPresets.DOM;
        const fill = (/** @type {BuilderElement} */ el, /** @type {Node_} */ n) => {
            el.setTag(n.tag);
            for (const [k, v] of Object.entries(n.attrs)) { el.setAttribute(k, v); }
            if (n.tag === "svg") { el.setStyles([css.svg]); }
            if (n.link) { el.setStyles([css.link]); }
            if (n.text !== undefined) { el.setTextContent(n.text); }
            n.kids.forEach((k) => fill(el.append(DOM), k));
        };
        const root = api.elementBuilder(DOM);
        fill(root, tree);
        return root;
    }

    /** The map the user has selected, or the one around the selected region. @param {WebflowApi} api @param {AnyElement|null} el @returns {Promise<DOMElement|null>} */
    async function findMap(api, el) {
        if (!el) { return null; }
        if (el.type !== "DOM") { return null; }
        const isMap = async (/** @type {DOMElement} */ e) => Boolean(await e.getAttribute("data-region-map"));
        if (await isMap(el)) { return el; }
        const same = (/** @type {AnyElement} */ k) => k.id.element === el.id.element && k.id.component === el.id.component;
        const dom = /** @type {DOMElement[]} */ ((await api.getAllElements()).filter((e) => e.type === "DOM"));
        const flags = await Promise.all(dom.map(isMap));
        for (const e of dom.filter((_, i) => flags[i])) {
            const kids = await e.getChildren(), deep = await Promise.all(kids.map(async (k) => (k.type === "DOM" ? k.getChildren() : [])));
            if ([...kids, ...deep.flat()].some(same)) { return e; }
        }
        return null;
    }

    /** Reads the settings back from the elements themselves, so edits made by hand in Webflow are kept. @param {DOMElement} svg @returns {Promise<Config>} */
    async function read(svg) {
        const get = async (/** @type {DOMElement} */ e, /** @type {string} */ k) => (await e.getAttribute(k)) || "";
        /** @type {Config} */
        const cfg = { key: await get(svg, "data-region-map"), fill: await get(svg, "data-fill"), linked: await get(svg, "data-linked"), border: await get(svg, "stroke"), newTab: (await get(svg, "data-new-tab")) === "1", rows: {} };
        const kids = await svg.getChildren();
        await Promise.all(kids.map(async (kid) => {
            if (kid.type !== "DOM") { return; }
            const link = (await kid.getTag()) === "a", path = link ? (await kid.getChildren())[0] : kid;
            if (!path || path.type !== "DOM") { return; }
            const row = { url: link ? await get(kid, "href") : "", text: await get(path, "data-text"), color: await get(path, "data-color") };
            if (row.url || row.text || row.color) { cfg.rows[await get(path, "data-region")] = row; }
        }));
        return cfg;
    }

    /** Inserts a new map, or puts it where the old one is and then removes the old one. @param {WebflowApi} api @param {MapData} map @param {Config} cfg @param {AnyElement} target @param {DOMElement|null} old */
    async function place(api, map, cfg, target, old) {
        const tree = describe(map, cfg), n = count(tree);
        if (n > MAX_ELEMENTS) { throw new Error(`This map would need ${n} elements and the limit is ${MAX_ELEMENTS}. Remove ${n - MAX_ELEMENTS} links.`); }
        const root = await toBuilder(api, tree);
        if (old) { const el = await old.after(root); await old.remove(); return el; } // the old map goes only after the new one is in
        return target.children ? target.append(root) : target.after(root);
    }

    return { MAX_ELEMENTS, HEX, cleanUrl, norm, lookup, parseRows, importRows, describe, count, findMap, read, place };
})();
if (typeof module !== "undefined") { module.exports = RM; }
