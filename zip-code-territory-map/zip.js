"use strict";
/* /zip-code-territory-map/: reads a list of ZIP codes and territories, or clicks on the map, and gives the finished map to order.js. The list stays in the browser. */
const TERRITORY = (() => {
    const UNIT = 5000, HEX = /^#[0-9a-f]{6}$/i, CODEY = /\bzip\b|zip ?codes?|zip3|postal|^codes?$/i, NAMEY = /territor|region|area|rep\b|sales|manager|owner|team|name|zone|branch|dealer|driver/i, COLOR = /colou?r/i;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    /* by: {all: [ZIP3 in order], state: {TX: [...]}, names: {texas: "TX"}} */
    const index = (m) => { const state = {}; for (const f of m.f) { (state[f.s] ||= []).push(f.i); } return { all: m.f.map((f) => f.i).sort(), state, names: Object.fromEntries(m.st.map((s) => [s.n.toLowerCase(), s.i])) }; };
    const area = () => "US";
    function ranges(list, by) {
        const have = new Set(list), out = [];
        for (let i = 0; i < by.all.length; i++) { if (have.has(by.all[i])) { let j = i; while (have.has(by.all[j + 1])) { j++; } out.push(i === j ? by.all[i] : j > i + 1 ? `${by.all[i]}–${by.all[j]}` : `${by.all[i]}, ${by.all[j]}`); i = j; } }
        return out.join(", ");
    }
    function split(text) {
        const line = text.split(/\r?\n/).find((l) => l.trim()) || "", sep = ["\t", ";", ","].find((c) => line.includes(c)) || ",", rows = []; let cell = "", row = [], q = false, n = 1, from = 1;
        const end = () => { row.push(cell.trim()); cell = ""; }, close = () => { end(); if (row.some(Boolean)) { rows.push({ n: from, c: row }); } row = []; from = n; };
        for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += c; i++; } else { q = false; } } else { cell += c; if (c === "\n") { n++; } } } else if (c === '"' && !cell.trim()) { q = true; cell = ""; } else if (c === sep) { end(); } else if (c === "\n") { n++; close(); } else if (c !== "\r") { cell += c; } }
        n++; close(); return rows;
    }
    /* One cell to [{zips, level, text}] or null. level: 3 – named as a 3-digit area, 2 – a five-digit code, 1 – a whole state. */
    function codes(cell, by) {
        const out = [], state = by.names[cell.trim().toLowerCase()]; if (state) { return [{ zips: by.state[state] || [], level: 1, text: cell }]; }
        const text = cell.replace(/(\d)\s*(?:–|—|-|\bto\b|\bthrough\b|\bthru\b)\s*(?=\d)/gi, "$1-");
        for (const p of text.split(/[\s,;/&+]+|\band\b/i).filter(Boolean)) {
            const up = p.toUpperCase().replace(/X+$/, (x) => (/^\d{3}XX$/i.test(p) ? "" : x)); let m;
            if (by.state[up]) { out.push({ zips: by.state[up], level: 1, text: p }); }
            else if (by.five) { // 5-digit map: a whole code, the first three digits of many codes, or a range
                if ((m = /^(\d{5})-\d{4}$/.exec(up)) || (m = /^(\d{4,5})$/.exec(up))) { const z = m[1].padStart(5, "0"); out.push({ zips: by.of[z] ? [z] : [], level: 3, text: p }); }
                else if ((m = /^(\d{1,3})$/.exec(up))) { const z = m[1].padStart(3, "0"); out.push({ zips: by.all.filter((q) => q.startsWith(z)), level: 2, text: p }); }
                else if ((m = /^(\d{5})-(\d{5})$/.exec(up)) || (m = /^(\d{1,3})-(\d{1,3})$/.exec(up))) { const long = m[1].length === 5, a = m[1].padStart(3, "0"), b = m[2].padStart(3, "0"); if (a > b) { return null; } out.push({ zips: by.all.filter((q) => (long ? q >= a && q <= b : q.slice(0, 3) >= a && q.slice(0, 3) <= b)), level: long ? 3 : 2, text: p }); }
                else { return null; }
            }
            else if ((m = /^(\d{5})-(\d{4})$/.exec(up)) || (m = /^(\d{4,5})$/.exec(up))) { const z = m[1].padStart(5, "0").slice(0, 3); out.push({ zips: by.all.includes(z) ? [z] : [], level: 2, text: p }); }
            else if ((m = /^(\d{1,3})$/.exec(up))) { const z = m[1].padStart(3, "0"); out.push({ zips: by.all.includes(z) ? [z] : [], level: 3, text: p }); }
            else if ((m = /^(\d{1,3})-(\d{1,3})$/.exec(up)) || (m = /^(\d{5})-(\d{5})$/.exec(up))) { const a = m[1].length > 3 ? m[1].slice(0, 3) : m[1].padStart(3, "0"), b = m[2].length > 3 ? m[2].slice(0, 3) : m[2].padStart(3, "0"); if (a > b) { return null; } out.push({ zips: by.all.filter((z) => z >= a && z <= b), level: m[1].length > 3 ? 2 : 3, text: p }); }
            else { return null; }
        }
        return out.length ? out : null;
    }
    const no = (why, bad) => ({ why, bad: bad || [] });
    function check(text, by) {
        let rows = split(text.replace(/^\ufeff/, "")); if (!rows.length) { return no("The list is empty."); }
        const width = Math.max(...rows.map((r) => r.c.length)); if (width < 2) { return no("Every line needs two columns: ZIP code and territory, with a tab, a semicolon or a comma between them."); }
        const get = (r, c) => r.c[c] || "", cols = Array.from({ length: width }, (_, c) => c), first = rows[0], headed = rows.length > 1 && !cols.some((c) => codes(get(first, c), by)) && (first.c.some((v) => CODEY.test(v) || NAMEY.test(v) || COLOR.test(v))), H = cols.map((c) => (headed ? get(first, c) : "")); if (headed) { rows = rows.slice(1); }
        const used = cols.filter((c) => rows.some((r) => get(r, c))), share = (c) => { const v = rows.map((r) => get(r, c)).filter(Boolean); return v.filter((x) => codes(x, by)).length / v.length; };
        const hue = used.find((c) => COLOR.test(H[c]) || rows.every((r) => !get(r, c) || HEX.test(get(r, c)))), rest = used.filter((c) => c !== hue), good = rest.filter((c) => share(c) >= 0.5);
        if (!good.length) { return no("We found no column with US ZIP codes. Put the ZIP code (3 or 5 digits) in one column and the territory in another."); }
        // Territories may be numbers too: the ZIP column is the one with the heading, else with the longer codes, else the first one.
        const long = (c) => rows.reduce((s, r) => s + get(r, c).length, 0), code = good.find((c) => /zip/i.test(H[c])) ?? good.find((c) => CODEY.test(H[c])) ?? good.slice().sort((a, b) => share(b) - share(a) || long(b) - long(a) || a - b)[0];
        let other = rest.filter((c) => c !== code); if (other.length > 1) { const n = other.filter((c) => NAMEY.test(H[c]) && !/customer|account|company|city|street|address|state/i.test(H[c])); if (n.length === 1) { other = n; } }
        if (!other.length) { return no("Every line needs a territory next to the ZIP code."); }
        if (other.length > 1) { return no("There are several columns besides the ZIP code, and we cannot tell which one is the territory. Please keep two columns: ZIP code and territory. Put several ZIP codes of one line in quotes."); }
        const names = {}, color = {}, bad = [], votes = new Map(), wins = new Map();
        for (const r of rows) {
            const c = get(r, code), t = get(r, other[0]).replace(/\s+/g, " "), h = hue === undefined ? "" : get(r, hue); if (!c && !t) { continue; }
            const got = codes(c, by); if (!got) { bad.push(`Left out, line ${r.n}: ${c ? `${c.slice(0, 40)} is not a US ZIP code` : "no ZIP code"}`); continue; } if (!t) { bad.push(`Left out, line ${r.n}: ${c.slice(0, 40)} has no territory`); continue; }
            const name = (names["=" + t.toLowerCase()] ||= t); if (h) { if (HEX.test(h)) { color["=" + name] = h; } else { bad.push(`Line ${r.n}: ${h} is not a color like #1557a8, so we chose the color`); } }
            for (const g of got) { if (!g.zips.length) { bad.push(`Left out, line ${r.n}: ${g.text} is not on the map${by.five && /^\d{5}/.test(g.text) ? " (often a ZIP code for PO boxes or one company, which has no area)" : ""}`); } for (const z of g.zips) { const v = votes.get(z) || votes.set(z, [null, new Map(), new Map(), new Map()]).get(z); v[g.level].set(name, (v[g.level].get(name) || 0) + 1); } }
        }
        const owner = new Map(), torn = [], twice = [];
        for (const [z, v] of [...votes].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const top = v[3].size ? v[3] : v[2].size ? v[2] : v[1], best = [...top].sort((a, b) => b[1] - a[1]); owner.set(z, best[0][0]); if (best.length > 1) { (top === v[2] && !by.five ? torn : twice).push(`${z} (${best.map((q) => q[0]).join(", ")})`); wins.set(z, best[0][0]); } }
        if (!owner.size) { return no("No line has both a ZIP code and a territory.", bad); }
        const some = (l) => l.slice(0, 12).join("; ") + (l.length > 12 ? `; and ${l.length - 12} more` : ""), notes = [];
        if (twice.length) { notes.push(`In two territories, drawn as the first one named: ${some(twice)}`); } if (torn.length) { notes.push(`The smallest unit is the first three digits, so these went to the territory with most of their ZIP codes: ${some(torn)}`); }
        const list = [...new Set(owner.values())], states = new Set([...owner.keys()].map((z) => by.of[z])), free = by.all.filter((z) => states.has(by.of[z]) && !owner.has(z)); notes.push(...bad); if (free.length) { notes.push(`Not given to any territory, in the same states: ${ranges(free, by)}`); }
        const ordered = Object.values(names).filter((t) => list.includes(t)); return { owner, names: ordered, colour: color, notes, bad };
    }
    function compose(owner, names, color, by) {
        const cell = (c) => (/[,"\n;\t]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
        return names.map((t) => [t, [...owner].filter((q) => q[1] === t).map((q) => q[0])]).filter((q) => q[1].length).map(([t, z]) => [ranges(z, by), t, ...(color["=" + t] ? [color["=" + t]] : [])].map(cell).join(", ")).join("\n");
    }
    const load = (m) => { const by = index(m); by.of = Object.fromEntries(m.f.map((f) => [f.i, f.s])); by.many = Object.fromEntries(m.f.map((f) => [f.i, f.ss || [f.s]])); return by; };
    /* 5-digit map: which states a text may need, found through the first three digits. by3 is the index of the 3-digit map. */
    function wanted(raw, by3) {
        const text = raw.replace(/#[0-9a-f]{6}\b/gi, ""), out = new Set(), up = text.toUpperCase(); for (const q of up.match(/\d+/g) || []) { const z = (q.length > 3 ? q.padStart(5, "0") : q.padStart(3, "0")).slice(0, 3); for (const s of by3.many[z] || []) { out.add(s); } }
        for (const [, a, b] of up.matchAll(/(\d{1,5})\s*(?:–|—|-|TO|THRU|THROUGH)\s*(\d{1,5})/g)) { if (a.length === b.length && (a.length <= 3 || a.length === 5)) { const lo = a.padStart(3, "0").slice(0, 3), hi = b.padStart(3, "0").slice(0, 3); for (const z of by3.all) { if (z >= lo && z <= hi) { for (const s of by3.many[z]) { out.add(s); } } } } }
        const rows = split(text); for (const r of rows) { for (const c of r.c) { const v = c.trim(), s = by3.names[v.toLowerCase()]; if (s) { out.add(s); } else if (/^[A-Z]{2}([\s,;]+[A-Z]{2})*$/.test(v.toUpperCase())) { for (const w of v.toUpperCase().split(/[\s,;]+/)) { if (by3.state[w]) { out.add(w); } } } } }
        return [...out].sort();
    }
    const load5 = (files, by3) => { const all = Object.values(files).flatMap((m) => m.f.map((f) => f.i)).sort(), of = {}, state = {}; for (const [s, m] of Object.entries(files)) { state[s] = m.f.map((f) => f.i); for (const f of m.f) { of[f.i] = s; } } return { five: true, all, of, state, names: by3.names }; };
    const scene5 = (F, files, places) => ({ ground: F.land(files, null), towns: places });
    const WORDS5 = { one: "ZIP code", many: "ZIP codes", list: "ZIP codes in each territory", count: "ZIP codes", posts: "", sheet: [215.9, 279.4], credit: "Borders of ZIP code areas from US Census Bureau ZIP Code Tabulation Areas (2020), simplified. Not an official USPS map. Cities: Natural Earth." };
    /* The same grid for the map and for places.json. Alaska and Hawaii are moved next to the other states, so they are on the map only when they have a territory. */
    function scene(F, m, places, owner, by) {
        const out = ["AK", "HI"].filter((s) => !by.state[s].some((z) => owner.has(z))), key = out.join(); ((m.scenes ||= {})[key]) ||= F.land({ US: { ...m, fit: [1 / UNIT, 0, m.h], f: m.f.filter((f) => !out.includes(f.s)) } }, null);
        return { ground: m.scenes[key], towns: places && { ...places, towns: places.towns.filter((t) => !out.includes(t[3])) } };
    }
    const WORDS = { one: "ZIP area", many: "ZIP areas", list: "3-digit ZIP areas in each territory", count: "ZIP3 areas", posts: "5-digit ZIPs", sheet: [215.9, 279.4], credit: "Borders of 3-digit ZIP code areas drawn from US Census Bureau ZIP Code Tabulation Areas, simplified. Not an official USPS map. Cities: Natural Earth." };
    return { check, compose, ranges, codes, load, load5, wanted, scene, scene5, area, esc, WORDS, WORDS5 };
})();
if (typeof module !== "undefined") { module.exports = TERRITORY; }
if (typeof document !== "undefined") {
    const $ = (id) => document.getElementById(id), T = TERRITORY, NS = "http://www.w3.org/2000/svg"; let data, by, now = null, hand = "", fresh = [], timer, want = 0, towns = null, shapes = null;
    const get = (u) => fetch(u).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); });
    const ready = () => (data ||= get("/3-digit-zip-code-map/zip3.json").then((j) => { const m = ZIP3.decode(j); by3 = T.load(m); if (!by) { by = by3; } return m; }).catch((e) => { data = null; throw e; }));
    const tell = (detail) => { window.TERRITORY_NOW = detail; document.dispatchEvent(new CustomEvent("territories", { detail })); };
    /* 5-digit areas come in one file for each state. */
    const files = {}, five = () => $("level").value === "5", file = (s) => (files[s] ||= get(`/zip-code-territory-map/z5/${s}.json`).then(ZIP3.decode).catch((e) => { delete files[s]; throw e; })); let by3 = null, towns5 = null, drawn = "", land5 = null;
    async function data5(text) { await ready(); const need = T.wanted(text, by3); if (need.length > 16) { throw new Error("many"); } const got = await Promise.all(need.map(file)); return Object.fromEntries(need.map((s, i) => [s, got[i]])); }
    window.TERRITORY_SETUP = { keep: "zip-order", paid: "zip-paid", keepMore: () => ({ level: $("level").value }), back: (v) => { $("level").value = v.level || "3"; }, async plan(d, opt) {
        if (d.files) { towns5 ||= await get("places5.json"); const key = Object.keys(d.files).join(); if (!land5 || land5.key !== key) { land5 = { key, ...T.scene5(FINISH, d.files) }; } return FINISH.plan(d.r, land5.ground, { ...opt, words: T.WORDS5, ranges: (l) => T.ranges(l, d.by), towns: opt.towns ? towns5 : null }); }
        const m = await ready(); towns ||= await get("places.json"); const s = T.scene(FINISH, m, opt.towns ? towns : null, d.r.owner, by); return FINISH.plan(d.r, s.ground, { ...opt, words: T.WORDS, ranges: (l) => T.ranges(l, d.by), towns: s.towns }); } };
    const PALETTE = ["#8ecae6", "#ffb703", "#95d5b2", "#f4978e", "#cdb4db", "#e9c46a", "#80cbc4", "#f7a072", "#a5b4fc", "#c5e063", "#f5a3c7", "#c9b79c"], colors = {}; // a territory keeps its color while the page is open
    const paint = () => { const taken = new Set(now.r.names.concat(fresh).map((t) => colors["=" + t]).filter(Boolean)); for (const t of now.r.names.concat(fresh)) { if (now.r.colour["=" + t]) { colors["=" + t] = now.r.colour["=" + t].toLowerCase(); } else if (!colors["=" + t]) { const c = PALETTE.find((q) => !taken.has(q)) || PALETTE[Object.keys(colors).length % PALETTE.length]; colors["=" + t] = c; taken.add(c); } } };
    /* The map to click on is drawn once; later only the colors and the frame change. */
    function board(m, some) {
        const key = some ? "5" + Object.keys(some).join() : "3"; if (drawn === key) { return; } drawn = key; const s = document.createElementNS(NS, "svg"); s.setAttribute("role", "img"); s.setAttribute("aria-label", "Map of 3-digit ZIP code areas. The areas of each territory are listed below."); shapes = new Map();
        const g = document.createElementNS(NS, "g"); g.setAttribute("stroke", "#fff"); g.setAttribute("stroke-width", ".6"); g.setAttribute("stroke-linejoin", "round"); s.append(g);
        for (const q of some ? Object.values(some) : [m]) {
            const h = document.createElementNS(NS, "g"); if (some) { const [k, x, y] = q.fit; h.setAttribute("transform", `translate(${-x / k / 1000} ${-y / k / 1000}) scale(${1 / k / 1000})`); } g.append(h);
            for (const f of q.f) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", f.d); p.setAttribute("vector-effect", "non-scaling-stroke"); p.dataset.z = f.i; p.dataset.n = some ? `${f.i} ${f.n}, ${q.key}` : f.n; h.append(p); shapes.set(f.i, p); }
        }
        const l = document.createElementNS(NS, "path"); l.setAttribute("d", some ? "" : m.st.map((q) => q.d).join("")); l.setAttribute("fill", "none"); l.setAttribute("stroke", "#4a5561"); l.setAttribute("stroke-width", "1"); l.setAttribute("vector-effect", "non-scaling-stroke"); l.setAttribute("pointer-events", "none"); s.append(l); $("map").replaceChildren(s); const tip = document.createElement("div"); tip.id = "tip"; tip.hidden = true; $("map").append(tip);
    }
    function frame(m, some) { // the states in use, with some space around them
        if (some) { // 5 digits: close to the codes in use, so that small ones can be clicked
            const b = [1e9, 1e9, -1e9, -1e9]; for (const q of Object.values(some)) { const [k, x, y] = q.fit; for (const f of q.f) { if (now.r.owner.has(f.i)) { b[0] = Math.min(b[0], (f.box[0] - x) / k / 1000); b[1] = Math.min(b[1], (f.box[1] - y) / k / 1000); b[2] = Math.max(b[2], (f.box[2] - x) / k / 1000); b[3] = Math.max(b[3], (f.box[3] - y) / k / 1000); } } }
            const p = Math.max(b[2] - b[0], b[3] - b[1]) * 0.25 + 5; $("map").firstChild.setAttribute("viewBox", [b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p].map((v) => v.toFixed(2)).join(" ")); return;
        }
        const st = new Set([...now.r.owner.keys()].map((z) => by.of[z])), b = [1e9, 1e9, -1e9, -1e9]; for (const f of m.f) { if (st.has(f.s)) { b[0] = Math.min(b[0], f.box[0]); b[1] = Math.min(b[1], f.box[1]); b[2] = Math.max(b[2], f.box[2]); b[3] = Math.max(b[3], f.box[3]); } }
        const p = Math.max(b[2] - b[0], b[3] - b[1]) * 0.04 + 2; $("map").firstChild.setAttribute("viewBox", [b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p].map((v) => v.toFixed(1)).join(" "));
    }
    /* Codes on the map, only where they can be read at the size it has on the screen. */
    function codes(m, some) {
        const s = $("map").firstChild, v = (s.getAttribute("viewBox") || "").split(" ").map(Number), px = Math.min($("map").clientWidth / v[2], (innerHeight * 0.75) / v[3]); s.querySelector("#codes")?.remove(); if (!(px > 0)) { return; }
        const g = document.createElementNS(NS, "g"); g.id = "codes"; g.setAttribute("text-anchor", "middle"); g.setAttribute("fill", "#1d2126"); g.setAttribute("pointer-events", "none"); g.setAttribute("font-family", "Arial, Helvetica, sans-serif");
        for (const q of some ? Object.values(some) : [m]) { const [k, ox, oy] = some ? q.fit : [0.001, 0, 0], u = 1 / k / 1000; for (const f of q.f) {
            if (!f.c) { continue; } const x = (f.c[0] - ox) * u, y = (f.c[1] - oy) * u, size = Math.min(13, f.c[2] * u * px); if (size < 8 || x < v[0] || y < v[1] || x > v[0] + v[2] || y > v[1] + v[3]) { continue; }
            const e = document.createElementNS(NS, "text"); e.setAttribute("x", x.toFixed(3)); e.setAttribute("y", (y + (size / px) * 0.35).toFixed(3)); e.setAttribute("font-size", (size / px).toFixed(3)); e.textContent = f.i; g.append(e);
        } }
        s.append(g);
    }
    /* Buttons over the map: closer, wider and to the four sides. The first step closer goes to where the codes of the list are most crowded. */
    function move(z, dx, dy) {
        const s = $("map").firstChild, v = (s?.getAttribute("viewBox") || "").split(" ").map(Number); if (v.length !== 4 || !now) { return; } let cx = v[0] + v[2] * (0.5 + dx), cy = v[1] + v[3] * (0.5 + dy);
        if (z < 1 && !zoomed) { const p = []; for (const q of now.files ? Object.values(now.files) : [shown]) { const [k, x, y] = now.files ? q.fit : [0.001, 0, 0]; for (const f of q.f) { if (now.r.owner.has(f.i)) { p.push([((f.box[0] + f.box[2]) / 2 - x) / k / 1000, ((f.box[1] + f.box[3]) / 2 - y) / k / 1000]); } } } const mid = (i) => p.map((q) => q[i]).sort((a, b) => a - b)[Math.floor(p.length / 2)]; cx = mid(0); cy = mid(1); }
        zoomed = z < 1 || zoomed; s.setAttribute("viewBox", [cx - (v[2] * z) / 2, cy - (v[3] * z) / 2, v[2] * z, v[3] * z].map((q) => q.toFixed(3)).join(" ")); codes(shown, now.files);
    }
    let zoomed = false, shown = null;
    const color = (t) => colors["=" + t] || "#fff";
    function chips() {
        fresh = fresh.filter((t) => !now.r.names.includes(t)); const names = [...now.r.names, ...fresh]; if (hand !== null && !names.includes(hand)) { hand = names[0]; } paint();
        $("chips").replaceChildren(...[...names, null].map((t) => { const b = document.createElement("button"), i = document.createElement("i"); b.type = "button"; b.setAttribute("aria-pressed", String(hand === t)); i.style.background = t === null ? "#e6e9ed" : color(t); b.append(i, t === null ? "No territory" : t); b.addEventListener("click", () => { hand = t; for (const q of $("chips").children) { q.setAttribute("aria-pressed", String(q === b)); } }); return b; }));
    }
    const item = (t, c) => { const li = document.createElement("li"); if (c) { const i = document.createElement("i"); i.style.background = c; li.append(i); } li.append(t); return li; };
    function clear() { now = null; $("brush").hidden = true; $("map").hidden = true; $("legend").replaceChildren(); $("notes").replaceChildren(); tell(null); }
    async function run() {
        const text = $("data").value, id = ++want; if (!text.trim()) { $("result").textContent = ""; clear(); return; }
        let m, some = null; if (!by || five()) { $("result").textContent = "Loading the borders…"; }
        try { m = await ready(); if (five()) { some = await data5(text); } } catch (e) { if (id === want) { clear(); $("result").textContent = e.message === "many" ? "A map with 5-digit ZIP codes can hold up to 16 states. Please choose 3 digits, or shorten the list." : "The borders could not be loaded. Please try again."; } return; } if (id !== want) { return; }
        by = some ? T.load5(some, by3) : by3; if (some && !by.all.length) { clear(); $("result").textContent = "We found no US ZIP codes in the list."; return; }
        const r = T.check(text, by); if (r.why) { clear(); $("result").textContent = r.why; $("notes").replaceChildren(...r.bad.slice(0, 50).map((b) => item(b))); return; }
        now = { r, by, text, files: some }; board(m, some); chips(); $("map").hidden = false; $("brush").hidden = false; if (!keep || !(some || zoomed) || !$("map").firstChild.hasAttribute("viewBox")) { frame(m, some); zoomed = false; } keep = false; shown = m; codes(m, some); for (const [z, p] of shapes) { p.setAttribute("fill", r.owner.has(z) ? color(r.owner.get(z)) : "#e6e9ed"); p.style.fillOpacity = ""; }
        const n = r.owner.size; $("result").textContent = `${n.toLocaleString("en-US")} ZIP ${some ? "code" : "area"}${n === 1 ? "" : "s"} in ${r.names.length} territor${r.names.length === 1 ? "y" : "ies"}.`; for (const t of r.names) { r.colour["=" + t] ||= color(t); } // the finished map gets the same colors
        $("legend").replaceChildren(...r.names.map((t) => { const l = [...r.owner].filter((q) => q[1] === t).map((q) => q[0]), li = item(`${t} (${l.length}) `, color(t)), s = document.createElement("span"); s.textContent = T.ranges(l, by); li.append(s); return li; }));
        $("notes").replaceChildren(...r.notes.slice(0, 60).map((b) => item(b)), ...(r.notes.length > 60 ? [item(`and ${r.notes.length - 60} more`)] : [])); tell(now);
    }
    function write(owner, still = true) {
        const names = [...now.r.names, ...fresh], given = {}; for (const t of names) { given["=" + t] = color(t); } const text = T.compose(owner, names, given, by); if (!text) { $("say").textContent = "The map needs at least one area with a territory."; return; }
        if (hand !== null && !fresh.includes(hand)) { fresh.push(hand); } $("say").textContent = ""; $("example").textContent = ""; $("data").value = text; keep = still; run();
    }
    let keep = false; // while the visitor clicks, the map must not move
    function give(zs) { const o = new Map(now.r.owner), one = zs.length === 1 && hand !== null && o.get(zs[0]) === hand; for (const z of zs) { if (hand === null || one) { o.delete(z); } else { o.set(z, hand); } } write(o); }
    async function start(s) {
        if (!s) { return; } $("state").value = ""; if (s === "ALL" && five()) { $("say").textContent = "With 5-digit ZIP codes please choose single states."; return; }
        if (five()) { try { await ready(); const m = await file(s), list = m.f.map((f) => f.i); if (now) { const o = new Map(now.r.owner), free = list.filter((z) => !o.has(z)); if (hand === null) { hand = now.r.names[0]; } if (!free.length) { $("say").textContent = "All of it is already on the map."; return; } for (const z of free) { o.set(z, hand); } by = T.load5({ ...now.files, [s]: m }, by3); write(o, false); return; } } catch (e) { $("say").textContent = "The borders could not be loaded. Please try again."; return; } }
 try { await ready(); } catch (e) { $("say").textContent = "The borders could not be loaded. Please try again."; return; } const zs = five() ? [] : s === "ALL" ? by.all : by.state[s];
        if (now) { if (hand === null) { hand = now.r.names[0]; } const free = zs.filter((z) => !now.r.owner.has(z)); if (!free.length) { $("say").textContent = "All of it is already on the map."; return; } const o = new Map(now.r.owner); for (const z of free) { o.set(z, hand); } write(o); return; }
        if ($("data").value.trim()) { $("say").textContent = "Please correct or clear the list first."; return; }
        hand = "Territory 2"; fresh = ["Territory 2"]; $("data").value = `${s === "ALL" ? `"${T.ranges(zs, by)}"` : s}, Territory 1`; $("example").textContent = "Everything is in Territory 1 now. Territory 2 is chosen above the map: click the areas that belong to it."; await run(); hand = "Territory 2"; if (now) { chips(); }
    }
    for (const b of $("move").querySelectorAll("button")) { b.addEventListener("click", () => move(...b.dataset.go.split(" ").map(Number))); }
    $("state").addEventListener("change", () => start($("state").value));
    $("level").addEventListener("change", () => { $("say").textContent = ""; fresh = []; run(); });
    $("more").addEventListener("submit", (e) => { e.preventDefault(); const t = $("name").value.replace(/\s+/g, " ").trim(); if (!t || !now) { return; } const had = [...now.r.names, ...fresh].find((q) => q.toLowerCase() === t.toLowerCase()); if (!had) { fresh.push(t); } hand = had || t; $("name").value = ""; $("say").textContent = `Now click the areas that belong to ${hand}.`; chips(); });
    const spot = (e) => { const p = document.elementFromPoint(e.clientX, e.clientY); return p && p.dataset && p.dataset.z ? p : null; }; let over = null;
    $("map").addEventListener("pointerdown", (e) => { const p = e.pointerType === "mouse" && e.button === 0 && now && spot(e); if (p) { over = new Set([p]); e.preventDefault(); } });
    addEventListener("pointermove", (e) => { if (over && e.buttons & 1) { const p = spot(e); if (p) { over.add(p); if (over.size > 1) { for (const q of over) { q.style.fillOpacity = 0.4; } } } } });
    addEventListener("pointerup", () => { if (over) { const zs = [...over].map((p) => p.dataset.z); over = null; if (now) { give(zs); } } });
    $("map").addEventListener("click", (e) => { const p = e.pointerType !== "mouse" && e.isTrusted && now && spot(e); if (p) { give([p.dataset.z]); } });
    $("map").addEventListener("pointermove", (e) => { const p = spot(e), tip = $("tip"); if (!tip) { return; } tip.hidden = !p || !now; if (tip.hidden) { return; } const b = $("map").getBoundingClientRect(); tip.textContent = p.dataset.n + (now.r.owner.has(p.dataset.z) ? ": " + now.r.owner.get(p.dataset.z) : ""); tip.style.left = Math.max(0, Math.min(e.clientX - b.left + 12, b.width - tip.offsetWidth - 4)) + "px"; tip.style.top = e.clientY - b.top + 14 + "px"; });
    $("map").addEventListener("pointerleave", () => { if ($("tip")) { $("tip").hidden = true; } });
    $("data").addEventListener("input", () => { fresh = []; $("say").textContent = ""; $("example").textContent = ""; clearTimeout(timer); timer = setTimeout(run, 300); });
    $("sample").addEventListener("click", () => { $("data").value = $("sample").dataset.list; $("example").textContent = ""; run(); });
    const ask = new URLSearchParams(location.search), from = (ask.get("state") || "").toUpperCase(), zips = (ask.get("zips") || "").replace(/[^\d,-]/g, "").slice(0, 3000); if (ask.get("level") === "5") { $("level").value = "5"; }
    if (zips && !$("data").value.trim()) { $("data").value = `"${zips.replace(/,/g, ", ")}", Territory 1`; fresh = ["Territory 2"]; $("example").textContent = "Everything is in Territory 1 now. Choose Territory 2 above the map and click the ZIP codes that belong to it."; } if (!$("data").value.trim() && [...$("state").options].some((o) => o.value && o.value === from)) { start(from); } else if ($("data").value.trim()) { run(); }
}
