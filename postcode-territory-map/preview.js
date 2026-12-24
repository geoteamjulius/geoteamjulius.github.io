"use strict";
/* Quick preview of a territory list. The list stays in the browser: only the border files of its postcode areas are fetched.
   The rules for codes and exceptions are the same as in teritorijos.py, which draws the finished map (compared by sulyginti.py in the private repository). */
const TERRITORY = (() => {
    const PALETTE = ["#8ecae6", "#ffb703", "#95d5b2", "#f4978e", "#cdb4db", "#e9c46a", "#80cbc4", "#f7a072", "#a5b4fc", "#c5e063", "#f5a3c7", "#c9b79c"];
    const CREDIT = "Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026";
    const HEX = /^#[0-9a-f]{6}$/i, NAME = /^(sales |delivery |service )?(territor(y|ies)|area name|rep(resentative)?s?|sales ?(person|man|rep)|account manager|franchise(e)?|zone|owner|assigned( to)?)( name)?$/i, HEADING = /post ?-?codes?|district|outcode|sector|territor|\brep\b|colou?r|franchise|zone|owner|\barea\b/i;
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const area = (d) => /^[A-Z]+/.exec(d)[0], number = (d) => Number(d.slice(area(d).length) || 0), order = (a, b) => (area(a) < area(b) ? -1 : area(a) > area(b) ? 1 : number(a) - number(b));

    /* One code -> its districts, or the reason why not. by: {area: [districts in order]}. */
    function codes(text, by) {
        const s = text.trim().toUpperCase().replace(/\s+/g, " ").replace(/^([A-Z]{1,2}) (\d{1,2}[A-Z]?)(?= |$)/, "$1$2"), of = (a) => by[a] || [];
        if (/^BT(?:\d{1,2}(?: ?(?:-|–|TO) ?(?:BT)?\d{1,2}|(?: ?\d[A-Z]{2}| \d)?))?$/.test(s)) { return ["BT"]; }
        if (/^[A-Z]{1,2}$/.test(s)) { return of(s).length ? of(s) : "no such postcode area on the map"; }
        const r = /^([A-Z]{1,2})(\d{1,2}) ?(?:-|–|TO) ?([A-Z]{1,2})?(\d{1,2})$/.exec(s);
        if (r) {
            if (r[3] && r[3] !== r[1]) { return "a range must stay inside one area"; }
            const got = of(r[1]).filter((d) => number(d) >= +r[2] && number(d) <= +r[4]);
            return got.length ? got : "no districts in this range";
        }
        const c = /^([A-Z]{1,2}\d{1,2})[A-Z]?(?: ?\d[A-Z]{2}| \d)?$/.exec(s) || /^([A-Z]{1,2}\d)\d[A-Z]{2}$/.exec(s);
        if (!c) { return "not a UK postcode"; }
        const d = area(c[1]) + number(c[1]);
        return of(area(d)).includes(d) ? [d] : "this district is not on the map";
    }
    function pieces(text, by) {
        const out = [];
        for (const q of text.split(/\s*(?:[,;/&+\n]|\band\b)\s*/i)) {
            if (!q) { continue; }
            const got = codes(q, by), parts = q.trim().split(/\s+(?=[A-Za-z]{1,2}(?:\d|\s|$))/);
            if (typeof got === "string" && parts.length > 1 && parts.every((p) => Array.isArray(codes(p, by)))) { for (const p of parts) { out.push([p, codes(p, by)]); } } else { out.push([q, got]); }
        }
        return out;
    }

    /* Text -> [{n, cells}]. A quoted cell may hold separators and line breaks, as spreadsheets write them. */
    function table(text) {
        const sep = ["\t", ";", ","].map((s) => [s, text.split(/\r?\n/).filter((l) => l.includes(s)).length]).reduce((a, b) => (b[1] > a[1] ? b : a))[0], rows = [];
        let cells = [], cell = "", quoted = false, n = 1, from = 1;
        const end = () => { cells.push(cell.trim()); if (cells.some(Boolean)) { rows.push({ n: from, cells }); } cells = []; cell = ""; };
        const s = text.replace(/\r\n?/g, "\n");
        for (let i = 0; i < s.length; i++) {
            const c = s[i];
            if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += c; i++; } else if (c === '"') { quoted = false; } else { cell += c; } if (c === "\n") { n++; } }
            else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
            else if (c === sep) { cells.push(cell.trim()); cell = ""; }
            else if (c === "\n") { end(); from = ++n; }
            else { cell += c; }
        }
        end();
        return rows;
    }

    /* Which column is what. Returns {records: [[line, code, name, colour]]} or {why}: a layout that is not certain is not guessed. */
    function layout(rows, by) {
        const width = Math.max(0, ...rows.map((r) => r.cells.length)), is = (s) => { const p = s ? pieces(s, by) : []; return p.length > 0 && p.every((q) => Array.isArray(q[1])); };
        const all = Array.from({ length: width }, (_, i) => i), digit = (s) => /\d/.test(s) && is(s), first = rows[0];
        const heading = first && !first.cells.some(digit) && first.cells.filter(Boolean).length > 1 && (first.cells.some((c) => HEADING.test(c)) || (rows.length > 1 && rows[1].cells.every((c) => !c || digit(c)))) ? first.cells : null;
        const body = heading ? rows.slice(1) : rows, at = (r, c) => r.cells[c] || "", fill = (c) => body.map((r) => at(r, c)).filter(Boolean), title = (c) => (heading && heading[c]) || "";
        const used = all.filter((c) => fill(c).length), hex = used.filter((c) => /colou?r/i.test(title(c)) || fill(c).some((v) => HEX.test(v)));
        let code = used.filter((c) => !hex.includes(c) && fill(c).filter(is).length >= 0.6 * fill(c).length);
        const exact = code.filter((c) => fill(c).some((v) => /\d/.test(v))), named = code.filter((c) => /post ?-?code|district|outcode|sector/i.test(title(c)));
        if (named.length === 1) { code = named; } else if (code.length > 1 && exact.length) { code = code.filter((c) => exact.includes(c) || !(NAME.test(title(c)) || new Set(fill(c)).size * 1.5 < fill(c).length)); } else if (code.length > 1) { code = code.slice(0, 1); }
        if (!code.length) { const best = used.map((c) => [c, fill(c).filter(is).length]).sort((a, b) => b[1] - a[1])[0]; if (best && best[1]) { code = [best[0]]; } }
        if (!code.length) { return { why: "No UK postcodes found. Put a postcode, area (LS) or district (LS1) on each line, then the territory." }; }
        let text = used.filter((c) => !code.includes(c) && !hex.includes(c));
        if (text.length > 1) { const sure = text.filter((c) => NAME.test(title(c))); if (sure.length === 1) { text = sure; } }
        if (text.length > 1) { return { why: "There are several columns besides the postcode, and we cannot tell which one is the territory. Keep two columns, postcode and territory, or name one of them Territory." }; }
        if (code.length > 1) {
            if (text.length || !heading || code.some((c) => !title(c))) { return { why: "There are several columns with postcodes. Put one postcode on each line, or email us the list as it is." }; }
            return { records: code.flatMap((c) => body.filter((r) => at(r, c)).map((r) => [r.n, at(r, c), title(c), ""])) };
        }
        if (!text.length) { return { why: "Every line needs two columns: postcode and territory." }; }
        return { records: body.map((r) => [r.n, at(r, code[0]), at(r, text[0]), hex.length === 1 ? at(r, hex[0]) : ""]) };
    }

    /* A more exact entry wins over a wider one: YO15 for Tom beats YO for Hull. A full postcode or a sector is only a part of its district, so it is the weakest. */
    function assign(records, by) {
        const owner = new Map(), rank = {}, colour = {}, names = {}, clash = {}, inner = {}, bad = [], sectors = [];
        for (const [n, code, terr, hex] of records) {
            if (!code && !terr) { continue; }
            const found = pieces(code, by);
            if (!found.length) { bad.push(`Left out, line ${n}: no postcode`); continue; }
            if (!terr) { bad.push(`Left out, line ${n}: ${code}: no territory name`); continue; }
            const same = terr.replace(/\s+/g, " "), name = (names["=" + same.toLowerCase()] ||= same);
            if (hex) { if (HEX.test(hex)) { colour["=" + name] = hex; } else { bad.push(`Line ${n}: ${hex} is not a colour like #1557a8, so we chose the colour`); } }
            for (const [q, got] of found) {
                if (typeof got === "string") { bad.push(`Left out, line ${n}: ${q}: ${got}`); continue; }
                const sector = /^[A-Z]{1,2} ?\d{1,2}[A-Z]? \d$/i.test(q.trim()), w = sector || /\d[A-Z]{2}$/.test(q.toUpperCase()) ? 1e6 : got.length;
                if (sector) { sectors.push(q); }
                for (const d of got) {
                    const o = owner.get(d);
                    if (o === undefined) { owner.set(d, name); rank[d] = w; }
                    else if (o === name) { rank[d] = Math.min(rank[d], w); }
                    else if (w === rank[d]) { (clash[d] ||= new Set([o])).add(name); }
                    else if (w < rank[d]) { owner.set(d, name); rank[d] = w; delete clash[d]; inner[d] = o; }
                    else { inner[d] = name; }
                }
            }
        }
        for (const d of Object.keys(inner)) { if (clash[d] || inner[d] === owner.get(d)) { delete inner[d]; } }
        return { owner, colour, clash, inner, bad, sectors };
    }
    function ranges(list, by) {
        const have = new Set(list), out = [];
        for (const a of [...new Set(list.map(area))].sort()) {
            const every = by[a] || [a], mine = every.map((d) => have.has(d));
            if (mine.every(Boolean)) { out.push(`all of ${a}`); continue; }
            for (let i = 0; i < every.length; i++) { if (mine[i]) { let j = i; while (mine[j + 1]) { j++; } out.push(i === j ? every[i] : j > i + 1 ? `${every[i]}–${every[j]}` : `${every[i]}, ${every[j]}`); i = j; } }
        }
        return out.join(", ");
    }
    /* One sentence for each pair of territories, not for each district. */
    function exceptions(r, by) {
        const pairs = new Map();
        for (const d of Object.keys(r.inner).sort(order)) { const t = r.owner.get(d), o = r.inner[d], id = JSON.stringify([t, o]); if (!pairs.has(id)) { pairs.set(id, [t, o, []]); } pairs.get(id)[2].push(d); }
        return [...pairs.values()].map(([t, o, ds]) => `${ranges(ds, by)} ${ds.length === 1 ? "is" : "are"} drawn as ${t}, because ${ds.length === 1 ? "that entry is" : "those entries are"} more exact than the one for ${o}`);
    }
    /* The areas a text may need, before anything is loaded. */
    const wanted = (text, areas) => { const seen = new Set(text.toUpperCase().match(/(?<![A-Z])[A-Z]{1,2}(?![A-Z])/g) || []); return areas.filter((a) => seen.has(a) && a !== "BT"); };
    function check(text, by) {
        const got = layout(table(text), by);
        if (got.why) { return got; }
        const r = assign(got.records, by), names = [...new Set(r.owner.values())];
        if (!names.length) { return { why: "No line has both a postcode and a territory.", bad: r.bad }; }
        const used = new Set([...r.owner.keys()].map(area)), free = [...used].flatMap((a) => by[a] || []).filter((d) => !r.owner.has(d));
        const notes = Object.keys(r.clash).sort(order).map((d) => `In two territories: ${d} (${[...r.clash[d]].sort().join(", ")}); drawn as ${r.owner.get(d)}`)
            .concat(exceptions(r, by), r.bad);
        if (r.sectors.length) { notes.push(`${r.sectors.length === 1 ? `${r.sectors[0]} is a postcode sector and is drawn as its whole district` : `${r.sectors.length} postcode sectors, such as ${r.sectors[0]}, are drawn as their whole districts`}, because the district is the smallest unit`); }
        if (used.has("BT")) { notes.push("Northern Ireland (BT) is not in this quick preview, but it will be on the finished map"); }
        if (free.length) { notes.push(`Not given to any territory, in the same postcode areas: ${ranges(free, by)}`); }
        return { ...r, names, notes };
    }

    /* maps: {area: decoded file}. Every file has its own scale; fit = [k, x0, y0] puts it on the British grid. */
    function draw(r, maps, room = [960, 1000]) { // room: the width and height on the screen, for names of a readable size
        const on = Object.entries(maps).filter(([a]) => [...r.owner.keys()].some((d) => area(d) === a)); if (!on.length) { return null; }
        const spots = [], grid = (m, x, y) => [(x - m.fit[1]) / m.fit[0], (m.fit[2] - y) / m.fit[0]];
        for (const [, m] of on) { for (const f of m.f) { const a = grid(m, f.box[0], f.box[3]), b = grid(m, f.box[2], f.box[1]), c = f.c ? grid(m, f.c[0], f.c[1]) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; spots.push({ d: f.i, box: [...a, ...b], c, t: r.owner.get(f.i) }); } }
        const mine = spots.filter((s) => s.t), side = (i, f) => mine.reduce((v, s) => f(v, s.box[i]), mine[0].box[i]), pad = Math.max(side(2, Math.max) - side(0, Math.min), side(3, Math.max) - side(1, Math.min)) * 0.03;
        const x0 = side(0, Math.min) - pad, y0 = side(1, Math.min) - pad, x1 = side(2, Math.max) + pad, y1 = side(3, Math.max) + pad, k = Math.min(960 / (x1 - x0), 1000 / (y1 - y0)), W = Math.round((x1 - x0) * k), H = Math.round((y1 - y0) * k);
        const fill = {}, near = {};
        if (r.names.length > PALETTE.length) { for (let i = 0; i < mine.length; i++) { for (let j = i + 1; j < mine.length; j++) { const a = mine[i], b = mine[j]; if (a.t !== b.t && a.box[0] < b.box[2] && b.box[0] < a.box[2] && a.box[1] < b.box[3] && b.box[1] < a.box[3]) { (near["=" + a.t] ||= new Set()).add(b.t); (near["=" + b.t] ||= new Set()).add(a.t); } } } }
        for (const t of r.names) { if (r.colour["=" + t]) { fill["=" + t] = r.colour["=" + t]; } }
        for (const t of r.names) {
            if (fill["=" + t]) { continue; }
            const taken = new Set([...(near["=" + t] || [])].map((u) => fill["=" + u])), count = (c) => Object.values(fill).filter((v) => v === c).length;
            fill["=" + t] = PALETTE.map((c, i) => [taken.has(c), count(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0][3];
        }
        const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Preview of your territories. The districts of each territory are listed below." font-family="Arial, Helvetica, sans-serif">`];
        for (const [, m] of on) {
            const s = k / m.fit[0], [gx, gy] = grid(m, 0, 0);
            o.push(`<g transform="translate(${((gx - x0) * k).toFixed(3)} ${((y1 - gy) * k).toFixed(3)}) scale(${s.toFixed(6)})" stroke="#fff" stroke-width=".7" stroke-linejoin="round">`);
            for (const f of m.f) { const t = r.owner.get(f.i); o.push(`<path vector-effect="non-scaling-stroke" data-t="${esc(f.i + (t ? ": " + t : ": no territory"))}" fill="${t ? fill["=" + t] : "#e6e9ed"}" d="${f.d}"/>`); }
            o.push("</g>");
        }
        // A name goes to the free district closest to the middle of its territory. When there is none, the name is only in the legend.
        const boxes = [], size = 14 / Math.min(room[0] / W, room[1] / H, 1); let left = 0; o.push('<g font-size="' + size.toFixed(1) + '" font-weight="bold" text-anchor="middle" fill="#111820" stroke="#fff" stroke-width="' + (size / 4).toFixed(1) + '" stroke-linejoin="round" paint-order="stroke" pointer-events="none">');
        for (const t of r.names) {
            const own = mine.filter((s) => s.t === t); if (!own.length) { continue; }
            const mid = [0, 1].map((i) => own.reduce((v, s) => v + s.c[i], 0) / own.length), far = (s) => Math.hypot(s.c[0] - mid[0], s.c[1] - mid[1]), w = t.length * size * 0.58;
            const spot = (w > W ? [] : own.slice().sort((a, b) => far(a) - far(b))).map((s) => [Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, (s.c[0] - x0) * k)), (y1 - s.c[1]) * k])
                .find(([x, y]) => !boxes.some((b) => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < size * 1.15));
            if (!spot) { left++; continue; }
            const [x, y] = spot;
            boxes.push([x, y, w]); o.push(`<text x="${x.toFixed(1)}" y="${(y + size * 0.35).toFixed(1)}">${esc(t)}</text>`);
        }
        o.push("</g>");
        o.push(`<g fill="#1d2126" opacity=".12" font-weight="bold" text-anchor="middle" font-size="${Math.round(W / 8)}" pointer-events="none">${[0.3, 0.75].map((q) => `<text transform="translate(${W / 2} ${Math.round(H * q)}) rotate(-20)">PREVIEW</text>`).join("")}</g>`);
        return { svg: o.join("") + "</svg>", fill, left };
    }
    /* The list as text for an email. Mail programs turn tabs into spaces, so the columns are parted by semicolons. */
    const letter = (text) => { const t = text.trim().replace(/\r\n?/g, "\n"); return t.includes("\t") ? table(t).map((r) => r.cells.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";").replace(/;+$/, "")).join("\n") : t; };
    return { letter, codes, pieces, table, layout, assign, ranges, wanted, check, draw, area, esc, CREDIT };
})();
if (typeof module !== "undefined") { module.exports = TERRITORY; }
if (typeof document !== "undefined") {
    const $ = (id) => document.getElementById(id), AREAS = $("try").dataset.areas.split(" "), files = {}, T = TERRITORY;
    const load = (a) => (files[a] ||= fetch(`/uk-postcode-map/d/${a}.json`).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(ZIP3.decode).catch((e) => { delete files[a]; throw e; }));
    const item = (text, colour) => { const li = document.createElement("li"); if (colour) { const i = document.createElement("i"); i.style.background = colour; li.append(i); } li.append(text); return li; };
    let timer, want = 0;
    const clear = () => { $("map").replaceChildren(); $("legend").replaceChildren(); $("notes").replaceChildren(); $("order").hidden = true; };
    async function run() {
        const text = $("data").value, id = ++want;
        if (!text.trim()) { $("result").textContent = ""; clear(); return; }
        const need = T.wanted(text, AREAS), maps = {}; if (need.some((a) => !files[a])) { $("result").textContent = "Loading the borders…"; }
        try { const got = await Promise.all(need.map(load)); need.forEach((a, i) => { maps[a] = got[i]; }); } catch (e) { if (id === want) { clear(); $("result").textContent = "The borders could not be loaded. Please try again, or email us the list."; } return; }
        if (id !== want) { return; } // the list was changed meanwhile
        const by = Object.fromEntries(need.map((a) => [a, maps[a].f.map((f) => f.i).sort((x, y) => x.slice(a.length) - y.slice(a.length))])), r = T.check(text, by);
        clear();
        if (r.why) { $("result").textContent = r.why; $("notes").replaceChildren(...(r.bad || []).slice(0, 100).map((b) => item(b))); return; }
        const pic = T.draw(r, maps, [$("map").clientWidth, window.innerHeight * 0.85]), num = {}; for (const t of r.owner.values()) { num["=" + t] = (num["=" + t] || 0) + 1; }
        $("result").textContent = `${r.owner.size.toLocaleString("en-GB")} district${r.owner.size === 1 ? "" : "s"} in ${r.names.length} territor${r.names.length === 1 ? "y" : "ies"}.${pic && pic.left ? ` ${pic.left} name${pic.left === 1 ? " does" : "s do"} not fit on this small preview and ${pic.left === 1 ? "is" : "are"} only in the legend.` : ""}`;
        if (pic) { $("map").innerHTML = pic.svg + '<div id="tip" hidden></div>'; }
        $("legend").replaceChildren(...r.names.map((t) => item(`${t} (${num["=" + t]})`, pic ? pic.fill["=" + t] : "#e6e9ed")));
        $("notes").replaceChildren(...r.notes.slice(0, 100).map((b) => item(b)), ...(r.notes.length > 100 ? [item(`and ${r.notes.length - 100} more`)] : []));
        const start = "Title of the map:\nPaper size (A4 to A0):\nCompany name and address for the invoice:\n\n", link = (s) => `mailto:support@geoteam.app?subject=${encodeURIComponent("Territory map")}&body=${encodeURIComponent(start + s)}`, full = link("My list:\n" + T.letter(text) + "\n");
        const fits = full.length < 1900; $("send").href = fits ? full : link("My list is attached (postcode, territory).\n"); // long mailto links are cut by some mail programs
        $("how").textContent = fits ? "Your list is already in the email." : "Your list is too long for an email link, so please attach the file or paste the list."; $("order").hidden = false;
    }
    $("data").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 300); });
    $("sample").addEventListener("click", async () => { try { const r = await fetch("yorkshire-territory-list.csv"); if (!r.ok) { throw new Error(r.status); } $("data").value = (await r.text()).replace(/^\ufeff/, ""); run(); } catch (e) { $("result").textContent = "The sample could not be loaded."; } });
    $("map").addEventListener("pointermove", (e) => {
        const t = e.target.getAttribute && e.target.getAttribute("data-t"), tip = $("tip"); if (!tip) { return; }
        tip.hidden = !t; if (!t) { return; }
        const box = $("map").getBoundingClientRect(); tip.textContent = t; tip.style.left = Math.max(0, Math.min(e.clientX - box.left + 12, box.width - tip.offsetWidth - 4)) + "px"; tip.style.top = e.clientY - box.top + 14 + "px";
    });
    $("map").addEventListener("pointerleave", () => { if ($("tip")) { $("tip").hidden = true; } });
    try { const s = sessionStorage.getItem("territory-list"); if (s) { sessionStorage.removeItem("territory-list"); $("data").value = s; } } catch (e) { /* no storage in this browser */ } // the list comes from the free postcode map
    if ($("data").value.trim()) { run(); } // the browser may keep the text after a reload
}
