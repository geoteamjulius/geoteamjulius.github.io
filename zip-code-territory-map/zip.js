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
            for (const g of got) { if (!g.zips.length) { bad.push(`Left out, line ${r.n}: ${g.text} is not on the map`); } for (const z of g.zips) { const v = votes.get(z) || votes.set(z, [null, new Map(), new Map(), new Map()]).get(z); v[g.level].set(name, (v[g.level].get(name) || 0) + 1); } }
        }
        const owner = new Map(), torn = [], twice = [];
        for (const [z, v] of [...votes].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const top = v[3].size ? v[3] : v[2].size ? v[2] : v[1], best = [...top].sort((a, b) => b[1] - a[1]); owner.set(z, best[0][0]); if (best.length > 1) { (top === v[2] ? torn : twice).push(`${z} (${best.map((q) => q[0]).join(", ")})`); wins.set(z, best[0][0]); } }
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
    const load = (m) => { const by = index(m); by.of = Object.fromEntries(m.f.map((f) => [f.i, f.s])); return by; };
    /* The same grid for the map and for places.json. Alaska and Hawaii are moved next to the other states, so they are on the map only when they have a territory. */
    function scene(F, m, places, owner, by) {
        const out = ["AK", "HI"].filter((s) => !by.state[s].some((z) => owner.has(z))), key = out.join(); ((m.scenes ||= {})[key]) ||= F.land({ US: { ...m, fit: [1 / UNIT, 0, m.h], f: m.f.filter((f) => !out.includes(f.s)) } }, null);
        return { ground: m.scenes[key], towns: places && { ...places, towns: places.towns.filter((t) => !out.includes(t[3])) } };
    }
    const WORDS = { one: "ZIP area", many: "ZIP areas", list: "3-digit ZIP areas in each territory", count: "ZIP3 areas", posts: "5-digit ZIPs", sheet: [215.9, 279.4], credit: "Borders of 3-digit ZIP code areas drawn from US Census Bureau ZIP Code Tabulation Areas, simplified. Not an official USPS map. Cities: Natural Earth." };
    return { check, compose, ranges, codes, load, scene, area, esc, WORDS };
})();
if (typeof module !== "undefined") { module.exports = TERRITORY; }
if (typeof document !== "undefined") {
    const $ = (id) => document.getElementById(id), T = TERRITORY, NS = "http://www.w3.org/2000/svg"; let data, by, now = null, hand = "", fresh = [], timer, want = 0, towns = null, shapes = null;
    const get = (u) => fetch(u).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); });
    const ready = () => (data ||= get("/3-digit-zip-code-map/zip3.json").then((j) => { const m = ZIP3.decode(j); by = T.load(m); return m; }).catch((e) => { data = null; throw e; }));
    const tell = (detail) => { window.TERRITORY_NOW = detail; document.dispatchEvent(new CustomEvent("territories", { detail })); };
    window.TERRITORY_SETUP = { keep: "zip-order", paid: "zip-paid", async plan(d, opt) { const m = await ready(); towns ||= await get("places.json"); const s = T.scene(FINISH, m, opt.towns ? towns : null, d.r.owner, by); return FINISH.plan(d.r, s.ground, { ...opt, words: T.WORDS, ranges: (l) => T.ranges(l, by), towns: s.towns }); } };
    const PALETTE = ["#8ecae6", "#ffb703", "#95d5b2", "#f4978e", "#cdb4db", "#e9c46a", "#80cbc4", "#f7a072", "#a5b4fc", "#c5e063", "#f5a3c7", "#c9b79c"], colors = {}; // a territory keeps its color while the page is open
    const paint = () => { const taken = new Set(now.r.names.concat(fresh).map((t) => colors["=" + t]).filter(Boolean)); for (const t of now.r.names.concat(fresh)) { if (now.r.colour["=" + t]) { colors["=" + t] = now.r.colour["=" + t].toLowerCase(); } else if (!colors["=" + t]) { const c = PALETTE.find((q) => !taken.has(q)) || PALETTE[Object.keys(colors).length % PALETTE.length]; colors["=" + t] = c; taken.add(c); } } };
    /* The map to click on is drawn once; later only the colors and the frame change. */
    function board(m) {
        if (shapes) { return; } const s = document.createElementNS(NS, "svg"); s.setAttribute("role", "img"); s.setAttribute("aria-label", "Map of 3-digit ZIP code areas. The areas of each territory are listed below."); shapes = new Map();
        const g = document.createElementNS(NS, "g"); g.setAttribute("stroke", "#fff"); g.setAttribute("stroke-width", ".6"); g.setAttribute("stroke-linejoin", "round"); s.append(g);
        for (const f of m.f) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", f.d); p.setAttribute("vector-effect", "non-scaling-stroke"); p.dataset.z = f.i; p.dataset.n = f.n; g.append(p); shapes.set(f.i, p); }
        const l = document.createElementNS(NS, "path"); l.setAttribute("d", m.st.map((q) => q.d).join("")); l.setAttribute("fill", "none"); l.setAttribute("stroke", "#4a5561"); l.setAttribute("stroke-width", "1"); l.setAttribute("vector-effect", "non-scaling-stroke"); l.setAttribute("pointer-events", "none"); s.append(l); $("map").replaceChildren(s); const tip = document.createElement("div"); tip.id = "tip"; tip.hidden = true; $("map").append(tip);
    }
    function frame(m) { // the states in use, with some space around them
        const st = new Set([...now.r.owner.keys()].map((z) => by.of[z])), b = [1e9, 1e9, -1e9, -1e9]; for (const f of m.f) { if (st.has(f.s)) { b[0] = Math.min(b[0], f.box[0]); b[1] = Math.min(b[1], f.box[1]); b[2] = Math.max(b[2], f.box[2]); b[3] = Math.max(b[3], f.box[3]); } }
        const p = Math.max(b[2] - b[0], b[3] - b[1]) * 0.04 + 2; $("map").firstChild.setAttribute("viewBox", [b[0] - p, b[1] - p, b[2] - b[0] + 2 * p, b[3] - b[1] + 2 * p].map((v) => v.toFixed(1)).join(" "));
    }
    const color = (t) => colors["=" + t] || "#fff";
    function chips() {
        fresh = fresh.filter((t) => !now.r.names.includes(t)); const names = [...now.r.names, ...fresh]; if (hand !== null && !names.includes(hand)) { hand = names[0]; } paint();
        $("chips").replaceChildren(...[...names, null].map((t) => { const b = document.createElement("button"), i = document.createElement("i"); b.type = "button"; b.setAttribute("aria-pressed", String(hand === t)); i.style.background = t === null ? "#e6e9ed" : color(t); b.append(i, t === null ? "No territory" : t); b.addEventListener("click", () => { hand = t; for (const q of $("chips").children) { q.setAttribute("aria-pressed", String(q === b)); } }); return b; }));
    }
    const item = (t, c) => { const li = document.createElement("li"); if (c) { const i = document.createElement("i"); i.style.background = c; li.append(i); } li.append(t); return li; };
    function clear() { now = null; $("brush").hidden = true; $("map").hidden = true; $("legend").replaceChildren(); $("notes").replaceChildren(); tell(null); }
    async function run() {
        const text = $("data").value, id = ++want; if (!text.trim()) { $("result").textContent = ""; clear(); return; }
        let m; if (!by) { $("result").textContent = "Loading the borders…"; } try { m = await ready(); } catch (e) { if (id === want) { clear(); $("result").textContent = "The borders could not be loaded. Please try again."; } return; } if (id !== want) { return; }
        const r = T.check(text, by); if (r.why) { clear(); $("result").textContent = r.why; $("notes").replaceChildren(...r.bad.slice(0, 50).map((b) => item(b))); return; }
        now = { r, by, text }; board(m); chips(); $("map").hidden = false; $("brush").hidden = false; frame(m); for (const [z, p] of shapes) { p.setAttribute("fill", r.owner.has(z) ? color(r.owner.get(z)) : "#e6e9ed"); p.style.fillOpacity = ""; }
        const n = r.owner.size; $("result").textContent = `${n} ZIP area${n === 1 ? "" : "s"} in ${r.names.length} territor${r.names.length === 1 ? "y" : "ies"}.`; for (const t of r.names) { r.colour["=" + t] ||= color(t); } // the finished map gets the same colors
        $("legend").replaceChildren(...r.names.map((t) => { const l = [...r.owner].filter((q) => q[1] === t).map((q) => q[0]), li = item(`${t} (${l.length}) `, color(t)), s = document.createElement("span"); s.textContent = T.ranges(l, by); li.append(s); return li; }));
        $("notes").replaceChildren(...r.notes.slice(0, 60).map((b) => item(b)), ...(r.notes.length > 60 ? [item(`and ${r.notes.length - 60} more`)] : [])); tell(now);
    }
    function write(owner) {
        const names = [...now.r.names, ...fresh], given = {}; for (const t of names) { given["=" + t] = color(t); } const text = T.compose(owner, names, given, by); if (!text) { $("say").textContent = "The map needs at least one area with a territory."; return; }
        if (hand !== null && !fresh.includes(hand)) { fresh.push(hand); } $("say").textContent = ""; $("example").textContent = ""; $("data").value = text; run();
    }
    function give(zs) { const o = new Map(now.r.owner), one = zs.length === 1 && hand !== null && o.get(zs[0]) === hand; for (const z of zs) { if (hand === null || one) { o.delete(z); } else { o.set(z, hand); } } write(o); }
    async function start(s) {
        if (!s) { return; } $("state").value = ""; try { await ready(); } catch (e) { $("say").textContent = "The borders could not be loaded. Please try again."; return; } const zs = s === "ALL" ? by.all : by.state[s];
        if (now) { if (hand === null) { hand = now.r.names[0]; } const free = zs.filter((z) => !now.r.owner.has(z)); if (!free.length) { $("say").textContent = "All of it is already on the map."; return; } const o = new Map(now.r.owner); for (const z of free) { o.set(z, hand); } write(o); return; }
        if ($("data").value.trim()) { $("say").textContent = "Please correct or clear the list first."; return; }
        hand = "Territory 2"; fresh = ["Territory 2"]; $("data").value = `${s === "ALL" ? `"${T.ranges(zs, by)}"` : s}, Territory 1`; $("example").textContent = "Everything is in Territory 1 now. Territory 2 is chosen above the map: click the areas that belong to it."; await run(); hand = "Territory 2"; if (now) { chips(); }
    }
    $("state").addEventListener("change", () => start($("state").value));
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
    const from = (new URLSearchParams(location.search).get("state") || "").toUpperCase(); if (!$("data").value.trim() && [...$("state").options].some((o) => o.value && o.value === from)) { start(from); } else if ($("data").value.trim()) { run(); }
}
