"use strict";
/* Quick preview of a territory list. The list stays in the browser: only the border files of its postcode areas are fetched.
   The rules for codes, layouts and exceptions are the same, in the same order, as in sarasas.py and teritorijos.py, which draw the finished map (compared by sulyginti.py in the private repository). */
const TERRITORY = (() => {
    const PALETTE = ["#8ecae6", "#ffb703", "#95d5b2", "#f4978e", "#cdb4db", "#e9c46a", "#80cbc4", "#f7a072", "#a5b4fc", "#c5e063", "#f5a3c7", "#c9b79c"];
    const CREDIT = "Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026";
    /* Headings and special cells: see the same names in sarasas.py. */
    const CODE = /post ?-?codes?\b|postal codes?\b|\bzip|outcode|outward|^(covered |all )?(postal |post |delivery )?(districts?|sectors?)( codes?| covered| list)?( \d+)?$/i;
    const SURE = /^(sales |delivery |service )?(territor(y|ies)|area name|rep(resentative)?s?|sales ?(person|man|rep)|account manager|franchise(e)?|zone|owner|assigned( to)?)( name)?$/i, NAMEY = new RegExp(SURE.source + "|^(sales |delivery |service )?(region|team|branch|depot|division|group|hub|patch|manager|driver|engineer|agent)s?( name)?$", "i");
    const PLAIN = /^(sales |delivery |service |postal |post |postcode )?(territor(y|ies)|areas?|regions?|teams?|codes?|zones?|reps?|names?|districts?|sectors?|post ?-?codes?)( names?| codes?)?$/i, AREAS = /^(postal |post |delivery )?(areas?|codes?|covers?|coverage|covered)( codes?)?( \d+)?$/i;
    const STRICT = /note|comment|remark|^#$|\bid\b|^no\.?$|phone|mobile|mail|population|\bcounts?\b|customers|households|date|sales value|revenue|turnover/i, SOFT = /town|city|county|country|status|account|company|client|customer|address|street/i;
    const COLOUR = /colou?r|\bhex\b/i, HEX = /^#[0-9a-f]{6}$/i, LO = /\b(from|start|first|low(er|est)?|min(imum)?|begin(ning)?)\b/i, HI = /\b(to|end|last|high(er|est)?|upper|max(imum)?)\b/i;
    const EMPTY = "n\\s?/\\s?[ak]\\.?|n\\.a\\.?|na|#(n/a|ref!|value!|name\\?|div/0!|null!|num!|spill!|calc!)|[-–—.?*]+|null|nan", NONE = new RegExp(`^(${EMPTY})$`, "i"), FILLER = new RegExp(`^(${EMPTY}|nk|tbc|tba|tbd|none|nil|unknown|not known|not given|to be confirmed|blank|vacant|x+)$`, "i");
    const APART = /exclu(?!siv)|except|exempt|(?<![a-z])(excl|not|minus|without|w\/o|less|omit(s|ted)?|removed?|left out|leave out)(?![a-z])/i, OTHER = /(?<![a-z])(vat|tax|call|contact|mail|e-?mail|phone)(?![a-z])/i;
    const LEVELS = ["(postal |post ?-?code )?areas?", "(postal |post ?-?code )?districts?|outcodes?|outward", "(postal |post ?-?code )?sectors?", "(full )?(post ?-?codes?|postal)"].map((q) => new RegExp(`^(${q})( codes?)?$`, "i"));
    const LOOKS = /\b[A-Za-z]{1,2} ?\d{1,2}[A-Za-z]?\b|\b[A-Za-z]{1,2}\d{1,3}[A-Za-z]{2}\b/, INSIDE = /(?<![A-Za-z0-9])[A-Za-z]{1,2}\d{1,2}(?:[A-Za-z]|\d?[A-Za-z]{2})?(?![A-Za-z0-9])/g, WHOLE = /^[A-Za-z]{1,2}\d{1,2}[A-Za-z]?(?: ?\d[A-Za-z]{2})?$/;
    const NUMBERS = /^\d{1,2}[A-Za-z]?(\s*[-–,/&]\s*\d{1,2})*$/, NUMBERED = /^$|^(#|no\.?|nos\.?|nr\.?|num(ber)?s?)$|\b(district|sector|no|number)\b/i, side = (h) => (STRICT.test(h) || SOFT.test(h)) && !/manager|\brep\b|owner/i.test(h);
    const EXCEPT = /(?<![A-Za-z])(excl(uding|udes?|usive)?|except(ing|ions?|s)?|not?|minus|without|w\/o|apart|other than|less|but)(?![A-Za-z])|(?<![A-Za-z])ex(?![A-Za-z])[\s.:(]*[A-Z]{1,2} ?\d|(?<![A-Za-z])(?!ex)[A-Z]{1,2} ?\d[\s\S]*(?<![A-Za-z])ex\s+\d/i;
    const EXCLUDED = "it leaves something out, so list only the districts that belong to the territory", AWAY = ["JE", "GY", "IM"];
    /* Island districts that the open coastline does not have. */
    const TINY = ["TR22", "TR23", "TR25", "KA28", "PA41", "PH42"], OPEN = "it has no end, so write the last district too, for example LS10-LS29";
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
    /* A cell with an exception ("LS1-LS9 ex LS5") is not read, and bare letters are no area next to something that is not a code ("N/A", "B&NES"). A cell with a second territory in it ("LS1; South: BD1, BD2") is not read either. */
    function pieces(raw, by) {
        const text = raw.trim(), bad = (g) => typeof g === "string", bare = (q) => /^[A-Za-z]{1,2}$/.test(q.trim()), out = [];
        if (FILLER.test(text)) { return []; }
        // "TQ 1, EX 4": Exeter as an item of its own, not the word "ex". "LS10+" keeps its plus, so that it is reported.
        if (EXCEPT.test(text.replace(/(^|[,;:\n]\s*)EX\s+(?=\d)/g, "$1EX")) || (/(?<![A-Za-z])ex(?![A-Za-z0-9])/.test(text) && /[A-Z]/.test(text))) { return [[text, EXCLUDED]]; }
        for (const q of text.split(/\s*(?:[,;/&\n]|\+(?!\s*(?:[,;\n]|$))|\band\b)\s*/i)) {
            if (!q) { continue; }
            if (/\d\s*\+$/.test(q)) { out.push([q, OPEN]); continue; }
            const got = codes(q, by), parts = q.trim().split(/\s+(?=[A-Za-z]{1,2}(?:\d|\s|$))/);
            if (bad(got) && parts.length > 1 && parts.every((p) => !bad(codes(p, by)) && bare(p) === bare(parts[0]))) { for (const p of parts) { out.push([p, codes(p, by)]); } } else { out.push([q, got]); }
        }
        const two = out.find(([q, g]) => bad(g) && /[:=]/.test(q)), odd = two || out.find(([q, g]) => bad(g) && !AWAY.includes(q.trim().toUpperCase()));
        if (odd && out.length > 1 && (two || out.some(([q, g]) => !bad(g) && bare(q)))) { return [[text.replace(/\s+/g, " "), `${odd[0]} is not a postcode on the map, so nothing from this cell was used`]]; }
        return out;
    }

    /* A layout that is not certain is not guessed: the reading stops with a question. */
    class Question extends Error { constructor(key, text) { super(text); this.key = key; } }

    /* Text -> [rows, line of a quote that is never closed or 0]. A quoted cell may hold separators and line breaks, as spreadsheets write them. */
    function split(s, sep) {
        const rows = []; let cells = [], c = "", quoted = false, n = 1, from = 1, opened = 0;
        for (let i = 0; i <= s.length; i++) {
            const q = i < s.length ? s[i] : "\n";
            if (i === s.length && quoted) { rows.push({ n: from, cells: [...cells, c.trim()] }); return [rows, opened]; }
            if (quoted) { if (q === '"' && s[i + 1] === '"') { c += q; i++; } else if (q === '"') { quoted = false; } else { c += q; } if (q === "\n") { n++; } }
            else if (q === '"' && !c.trim()) { quoted = true; c = ""; opened = n; }
            else if (q === sep || q === "\n") { cells.push(c.trim()); c = ""; if (q === "\n") { rows.push({ n: from, cells }); cells = []; from = ++n; } }
            else { c += q; }
        }
        return [rows, 0];
    }

    /* What a cell is. Answers are kept, because the same cell is asked about many times. */
    function reader(by) {
        const memo = new Map(), get = (s) => { if (!memo.has(s)) { memo.set(s, pieces(s, by)); } return memo.get(s); };
        const valid = (s) => Boolean(s) && get(s).length > 0 && get(s).every((q) => Array.isArray(q[1])), digit = (s) => /\d/.test(s) && valid(s);
        return { get, valid, digit, inside: (s) => (s.match(INSIDE) || []).some(valid), coded: (s) => digit(s) || LOOKS.test(s), some: (s) => get(s).some((q) => Array.isArray(q[1])), dist: (s) => new Set(get(s).flatMap((q) => (Array.isArray(q[1]) ? q[1] : []))) };
    }

    /* The separator that splits most lines; on a tie the one that leaves no codes mixed with names ("LS1; LS2,Anna"). */
    function table(raw, by) {
        const { valid, inside } = reader(by), text = raw.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
        const all = ["\t", ";", ",", "|"].map((sep) => { const got = split(text, sep), wide = got[0].filter((r) => r.cells.length > 1); return { got, wide: wide.length, mixed: wide.reduce((n, r) => n + r.cells.filter((c) => inside(c) && !valid(c)).length, 0) }; });
        const best = all.reduce((a, b) => (b.wide > a.wide || (b.wide === a.wide && b.mixed < a.mixed) ? b : a)).got;
        if (best[1]) { throw new Question("quote", `A quotation mark that opens on line ${best[1]} is never closed, so the rest of the list became one cell. Please remove it.`); }
        return [best[0], text];
    }

    /* "Anna: LS1, LS2", "Anna - LS1", "LS1 - North" and "LS1 North team": only when every line with a code can be read like that. */
    function lines(rows, { get, valid, digit, inside, coded }) {
        const out = [], rest = [], name = (s) => Boolean(s) && !/[\t;,|"]/.test(s) && !inside(s) && !WHOLE.test(s);
        const starts = (s) => { const w = s.split(/[\s,;]/)[0]; return valid(s.split(/\s*[,;/&+]\s*/)[0]) || valid(w) || WHOLE.test(w); };
        const one = (t) => {
            for (const sep of [/\s*[:=]\s*/g, /\s+(?:[-–—]+>?|\|)\s+/g]) {
                for (const m of t.matchAll(sep)) {
                    const a = t.slice(0, m.index), b = t.slice(m.index + m[0].length);
                    if (m[0].includes(":") && valid(a) && valid(b) && digit(a) === digit(b)) { throw new Question("columns", `In the line “${t}” both sides are postcodes, and we cannot tell which one is the territory.`); }
                    if (name(a) && starts(b) && (!valid(a) || digit(b))) { return [b, a]; }
                    if (name(b) && valid(a) && (!valid(b) || digit(a))) { return [a, b]; }
                }
            }
            if (/[\t;,|:"]/.test(t)) { return null; }
            const w = t.split(/\s+/);
            for (let i = Math.min(w.length - 1, 6); i > 0; i--) {
                const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), bare = /^[A-Z]{1,2}$/.test(a);
                if (!((get(a).length === 1 && valid(a) && (bare || digit(a))) || (i === 1 && WHOLE.test(a)))) { continue; }
                if (!name(b) || !/\p{L}/u.test(b) || /^([&/+,–-]|(and|to|or)(?![\p{L}\d_]))/iu.test(b) || get(t)[0][1] === EXCLUDED || (bare && /^[A-Z]{1,2}$/.test(w[i]) && valid(w[i]))) { return null; }
                return [a, b];
            }
            return null;
        };
        // Another territory or any word among the codes ("LS1, LS2; South: BD1, BD2"): the other codes would go to the first name.
        const mixed = (s) => { const p = get(s); return !p.some((q) => q[1] === EXCLUDED) && (/[:=]/.test(s) || p.some(([q, g]) => typeof g === "string" && !AWAY.includes(q.trim().toUpperCase()) && /\p{L}/u.test(q.replace(/[A-Za-z]{1,2} ?\d\w*( \d\w*)?|\bto\b/gi, "")))); };
        for (const [n, t] of rows) {
            const got = one(t), p = get(t);
            if (got && (mixed(got[0]) || (t.startsWith(got[1]) && /[:=]/.test(got[1])))) { throw new Question("lines", `Line ${n} has other words between the postcodes: “${t.slice(0, 80)}”. If it holds two territories, put each one on its own line.`); }
            if (got && /^(exclu(?!siv)|excl(?![\p{L}\d_])|except|(minus|without)(?![\p{L}\d_]))/iu.test(got[1])) { throw new Question("except", `Line ${n} leaves something out: “${t.slice(0, 80)}”. Please list only the districts that belong to each territory.`); }
            if (got) { out.push([n, ...got]); } else if (coded(t) || valid(t) || (p.length && p[0][1] === EXCLUDED)) { return null; } else { rest.push(`Line ${n} was not read: ${t}`); }
        }
        return out.length ? [out, rest] : null;
    }

    /* Which column is what. Returns {records: [[line, code, name, colour]], notes, how} or {why, key}. */
    function layout(text, by) { try { return columns(text, by); } catch (e) { if (e instanceof Question) { return { why: e.message, key: e.key }; } throw e; } }
    function columns(text, by) {
        const is = reader(by), { get, valid, digit, inside, coded, some, dist } = is, notes = [], filled = (r) => r.cells.filter(Boolean), all = (list, f) => list.every((v) => f(v));
        const [rows, raw] = table(text, by), data = rows.map((r) => ({ n: r.n, cells: r.cells.map((c) => (NONE.test(c) ? "" : c)) })).filter((r) => r.cells.some(Boolean)), width = Math.max(0, ...data.map((r) => r.cells.length)), C = Array.from({ length: width }, (_, i) => i);
        for (const r of data) { while (r.cells.length < width) { r.cells.push(""); } }
        const single = data.every((r) => filled(r).length === 1), plainText = single ? data.map((r) => [r.n, filled(r)[0]]) : raw.includes('"') ? [] : raw.split("\n").map((t, i) => [i + 1, t.trim()]).filter((q) => q[1]);
        const got = lines(plainText, is);
        if (got) { const how = "Read as lines that each hold a territory and its postcodes"; return names(got[0].map((q) => [...q, ""]), [...got[1], how], how, is, false); }
        let first = data.findIndex((r) => r.cells.some((c) => valid(c))); if (first < 0) { first = data.findIndex((r) => r.cells.some((c) => some(c))); }
        if (first < 0) { throw new Question("nocode", data.some((r) => r.cells.some((c) => get(c).length && get(c)[0][1] === EXCLUDED)) ? "We cannot read lists with exceptions, such as “LS except LS5”. Please list only the districts that belong to each territory." : "No UK postcodes found. Put a postcode, area (LS) or district (LS1) on each line, then a comma or a tab, then the territory."); }
        const after = data.slice(first + 1).flatMap(filled).slice(0, Math.max(2, width)), top = filled(data[first]);
        if (top.length > 1 && all(top, (c) => valid(c) && !digit(c)) && after.length && all(after, digit)) { first++; } // territories called NE and NW above their columns
        // The heading is the line above the first code with most heading words or, without such words, the nearest one with two filled cells. A line with something like a code is data with a mistake.
        const word = (c) => CODE.test(c) || NAMEY.test(c) || PLAIN.test(c), above = data.map((_, i) => i).filter((i) => i < first && filled(data[i]).length > 1 && !data[i].cells.some(coded)), words = (i) => data[i].cells.filter(word).length;
        const best = above.reduce((a, b) => (a !== null && words(a) >= words(b) ? a : b), null), known = best !== null && words(best) > 0, head = known ? best : above.length ? above[above.length - 1] : null, H = head !== null ? data[head].cells : C.map(() => "");
        if (head !== null && !known) { notes.push(`Line ${data[head].n} was read as the names of the columns: ${H.filter(Boolean).join(", ")}`); }
        const skip = data.filter((r, i) => (head !== null ? i < head : i < first && filled(r).length === 1 && !coded(filled(r)[0])));
        for (const r of skip) { notes.push(`Line ${r.n} was not read: ${filled(r).join(", ")}`); }
        const body = data.filter((r, i) => !skip.includes(r) && i !== head), name = (c) => (H[c] ? `"${H[c]}"` : `column ${c + 1}`), fill = C.map((c) => body.map((r) => r.cells[c]).filter(Boolean)), used = C.filter((c) => fill[c].length), vals = fill.map((f) => f.filter((v) => get(v).length));
        const share = (list, f) => list.length > 0 && list.filter((v) => f(v)).length >= 0.6 * list.length, inBody = (c) => body.filter((r) => r.cells[c]);
        const covers = (a, b) => { const both = inBody(a).filter((r) => r.cells[b]); return both.length > 0 && both.every((r) => { const x = r.cells[a], y = r.cells[b]; return valid(x) && valid(y) && [...dist(y)].every((d) => dist(x).has(d)); }); };
        // May the more exact column b stand in for the wider a? Only with the same districts, or with plain headings ("Area", "District"), one code in a cell and no full postcodes. Otherwise b may be the office inside the territory.
        const level = (c) => LEVELS.findIndex((q) => q.test(H[c])), same = (p, q) => dist(p).size === dist(q).size && [...dist(q)].every((d) => dist(p).has(d));
        const finer = (a, b) => {
            const both = inBody(a).filter((r) => r.cells[b]).map((r) => [r.cells[a], r.cells[b]]);
            return both.every(([p, q]) => same(p, q)) || (level(a) >= 0 && level(a) < level(b) && both.every(([p, q]) => get(p).length === 1 && (dist(p).size === 1 || /^[A-Za-z]{1,2}$/.test(p)) && (same(p, q) || !/\d[A-Za-z]{2}(?![A-Za-z])/.test(q))));
        };
        const unsure = (a, b) => new Question("wider", `The postcodes in ${name(b)} lie inside those in ${name(a)}, and we cannot tell which of the two columns is the territory. Keep only that one.`);
        let codey = [], t = null, wide = [];
        // Columns that are not read are always reported, first the cells with codes or exceptions. When they are mostly codes, the reading stops.
        const shown = (c) => {
            const flat = (v) => v.replace(/\s+/g, " "), odd = [...new Set(fill[c].filter((v) => inside(v) || some(v) || get(v).some((q) => q[1] === EXCLUDED)).map(flat))], v = odd.length ? odd : [flat(fill[c][0])];
            return v.slice(0, 5).map((q) => q.slice(0, 60)).join("; ") + (v.length > 5 ? `; and ${v.length - 5} more like these` : "");
        };
        const done = (records, read, note, how) => {
            const rest = used.filter((c) => !read.includes(c));
            if (rest.some((c) => !wide.includes(c) && share(fill[c], valid))) { throw new Question("columns", "There are postcodes in columns that we would not read. Put all postcodes of a line in one cell, in quotes if they are separated by commas, or put one postcode on each line."); }
            return names(records, [...notes, ...(note ? [note] : []), ...rest.map((c) => `Not used: ${H[c] ? "column " : ""}${name(c)} (for example: ${shown(c)})`)], how || note, is, codey.length === 1 && t !== null && NAMEY.test(H[t]) && (CODE.test(H[codey[0]]) || AREAS.test(H[codey[0]])));
        };
        const cut = used.filter((c) => APART.test(H[c]) && !OTHER.test(H[c]));
        if (cut.length) { throw new Question("except", `The column ${cut.map(name).join(", ")} leaves something out. Please list only the districts that belong to each territory, without that column.`); }
        const hexes = used.filter((c) => COLOUR.test(H[c]) || fill[c].some((v) => HEX.test(v))), colour = hexes.length === 1 ? hexes[0] : null, hue = (r) => (colour === null ? "" : r.cells[colour]);
        const plain = used.filter((c) => !hexes.includes(c)), good = plain.filter((c) => share(vals[c], valid)), numeric = (v) => /\d/.test(v);
        if (!plain.length) { throw new Question("noname", "Every line needs two columns: postcode and territory."); }
        codey = plain.filter((c) => CODE.test(H[c]) && fill[c].some(some));
        if (!codey.length && good.length > 1) { // NW and SE are areas and also names of territories: repeated letters, or a column called Territory, are names
            const free = good.filter((c) => !NAMEY.test(H[c])), left = free.length ? free : good, sure = left.filter((c) => fill[c].some(numeric) || fill[c].length <= new Set(fill[c].map((v) => v.toLowerCase())).size * 1.5);
            codey = sure.length ? sure : left.slice(0, 1);
        }
        if (!codey.length) { codey = good.length ? good : [plain.reduce((a, b) => (fill[b].filter(valid).length > fill[a].filter(valid).length ? b : a))]; }
        if (codey.length === 1) {
            wide = plain.filter((c) => c !== codey[0] && covers(c, codey[0])); const odd = wide.find((c) => !finer(c, codey[0]));
            if (odd !== undefined) { throw unsure(odd, codey[0]); }
        }
        let text1 = plain.filter((c) => !codey.includes(c) && !wide.includes(c)); const titled = H.some(Boolean), before = text1;
        const index = (c) => { const v = fill[c]; return v.length === body.length && v.length > 1 && c < codey[0] && ["0", "1"].includes(v[0]) && v.every((q, i) => q === String(+v[0] + i)) && (titled ? NUMBERED.test(H[c]) : before.length > 1 && codey.length === 1); };
        text1 = text1.filter((c) => !index(c));
        if (titled) {
            const rest = text1.filter((c) => !side(H[c])), sure = text1.filter((c) => SURE.test(H[c]));
            text1 = sure.length === 1 && rest.every((c) => c === sure[0]) ? sure : rest.length ? rest : codey.length > 1 ? [] : text1.filter((c) => !STRICT.test(H[c]));
        }
        const letters = vals[codey[0]]; // LS and, in the next column, 1: the number of a district must not be lost
        if (codey.length === 1 && !letters.some(numeric) && before.some((c) => fill[c].every((v) => NUMBERS.test(v)) && !index(c) && NUMBERED.test(H[c]) && (!text1.includes(c) || H[c] || new Set(letters).size < letters.length))) { throw new Question("number", "One column has only postcode areas and the next one has numbers. If they are district numbers, join them into one column, such as LS1."); }
        if (text1.length > 1) { throw new Question("columns", "There are several columns besides the postcode, and we cannot tell which one is the territory. Keep two columns, postcode and territory. If one line has several postcodes separated by commas, put them in quotes."); }
        const low = codey.filter((c) => LO.test(H[c])), high = codey.filter((c) => HI.test(H[c])), span = low.length > 0 && high.length > 0;
        if (!text1.length) {
            if (codey.length === 1 || span) { throw new Question("noname", "Every line needs two columns: postcode and territory."); }
            const T = codey.map((c) => H[c]);
            if (!all(T, Boolean) || new Set(T.map((h) => h.toLowerCase())).size < T.length || T.some((h) => PLAIN.test(h) || CODE.test(h) || side(h)) || (T.every((h) => AREAS.test(h)) && before.some((c) => SOFT.test(H[c])))) { throw new Question("per", "There are several columns with postcodes, but not every one has the name of a territory at the top. Put one postcode on each line, then a comma or a tab, then the territory."); }
            const note = `Read as one column of postcodes for each territory: ${T.join(", ")}`;
            return done(codey.flatMap((c) => inBody(c).map((r) => [r.n, r.cells[c], H[c], ""])), codey, note);
        }
        t = text1[0];
        if (CODE.test(H[t])) { throw new Question("columns", `The column ${name(t)} should hold postcodes, but we found them in ${name(codey[0])}. Please check the headings.`); }
        if (codey.length === 2 && span && !(low.length === high.length && all(low, (c) => high.includes(c)))) {
            const [a, b] = low.includes(codey[0]) && high.includes(codey[1]) ? codey : [codey[1], codey[0]];
            return done(body.map((r) => [r.n, !r.cells[b] || r.cells[a] === r.cells[b] ? r.cells[a] : `${r.cells[a]}-${r.cells[b]}`, r.cells[t], hue(r)]), [a, b, t, colour], `Read as ranges from ${name(a)} to ${name(b)}`);
        }
        if (codey.length > 1) { // an area next to its district (LS and LS1): the more exact column stays
            const size = (c) => fill[c].reduce((n, v) => n + v.length, 0);
            const every = codey;
            for (const a of every) {
                const near = every.filter((q) => q !== a && covers(a, q) && (!covers(q, a) || size(q) > size(a) || (size(q) === size(a) && q > a))), b = near.find((q) => finer(a, q));
                if (!near.length) { continue; } if (b === undefined) { throw unsure(a, near[0]); }
                if (inBody(a).every((r) => r.cells[b])) { codey = codey.filter((c) => c !== a); wide.push(a); } else { throw new Question("columns", `${name(a)} and ${name(b)} hold the same postcodes, one more exactly than the other, but ${name(b)} is not filled on every line. Keep one of them.`); }
            }
        }
        if (!titled && t < codey[0] && fill[t].some((v) => /\s[A-Z]{1,2}$/.test(v) && valid(v.split(/\s+/).pop()))) { throw new Question("names", `The territory name in ${name(t)} ends with a postcode area. Put a comma or a tab between the name and the postcodes.`); }
        if (codey.length > 1) {
            const ends = body.filter((r) => r.cells[codey[0]] && r.cells[codey[1]]).map((r) => [[...dist(r.cells[codey[0]])], [...dist(r.cells[codey[1]])]]);
            if (codey.length === 2 && ends.length && ends.every(([a, b]) => a.length === 1 && b.length === 1 && area(a[0]) === area(b[0]) && number(a[0]) <= number(b[0])) && ends.some(([a, b]) => number(b[0]) - number(a[0]) > 1)) { throw new Question("range", "There are two columns with postcodes. If they are the first and the last district of a range, name them From and To. If not, put one postcode on each line."); }
            if (new Set(codey.map((c) => H[c]).filter(Boolean).map((h) => h.replace(/[\s\d#.]+/g, "").toLowerCase())).size > 1 || low.length || high.length) { throw new Question("columns", "There are several different columns with postcodes. Keep only the one that shows the territory."); }
            const records = body.flatMap((r) => { const own = codey.filter((c) => r.cells[c]); return own.length ? own.map((c) => [r.n, r.cells[c], r.cells[t], hue(r)]) : [[r.n, "", r.cells[t], hue(r)]]; });
            return done(records, [...codey, t, colour], `Read as several columns of postcodes, with the territory in ${name(t)}`);
        }
        const k = codey[0], how = `Read with the postcodes in ${name(k)} and the territories in ${name(t)}`;
        return done(body.map((r) => [r.n, r.cells[k], r.cells[t], hue(r)]), [k, t, colour], width > 3 || k > t || side(H[t]) || fill[t].some((v) => WHOLE.test(v)) ? how : null, how);
    }
    /* A territory whose name holds a code ("Anna: LS1") or is a general word ("Postcodes") means that the columns were mixed up. */
    function names(records, notes, how, { inside, some }, sure) {
        for (const [n, code, v] of records) {
            if (!v || !some(code) || (sure && WHOLE.test(v))) { continue; }
            if (inside(v) || WHOLE.test(v) || PLAIN.test(v)) { throw new Question("names", `Line ${n}: the territory name “${v.slice(0, 80)}” ${PLAIN.test(v) ? "looks like a heading" : "contains a postcode"}, so we are not sure how to read the list. Put a comma or a tab between the postcodes and the territory, and put several postcodes of one line in quotes.`); }
        }
        return { records, notes, how };
    }

    /* A more exact entry wins over a wider one: YO15 for Tom beats YO for Hull. A full postcode or a sector is only a part of its district, so it is the weakest. */
    function assign(records, by) {
        const owner = new Map(), entries = new Map(), colour = {}, names = {}, clash = {}, inner = {}, bad = [], sectors = [], fulls = [], subs = new Map(), asked = new Set();
        for (const [n, code, terr, hex] of records) {
            if (!code && !terr && !hex) { continue; }
            const found = pieces(code, by);
            if (!found.length) { bad.push(`Left out, line ${n}: no postcode`); continue; }
            if (!terr || terr === "0") { bad.push(`Left out, line ${n}: ${code}: no territory name`); continue; }
            const same = terr.replace(/\s+/g, " "), name = (names["=" + same.toLowerCase()] ||= same);
            if (hex) { if (HEX.test(hex)) { colour["=" + name] = hex; } else { bad.push(`Line ${n}: ${hex} is not a colour like #1557a8, so we chose the colour`); } }
            for (const [q, got] of found) {
                if (typeof got === "string") { bad.push(`Left out, line ${n}: ${q}: ${got}`); continue; }
                const sector = /^[A-Z]{1,2} ?\d{1,2}[A-Z]? \d$/i.test(q.trim()), full = /\d[A-Z]{2}$/.test(q.toUpperCase()), part = sector || full, id = part ? "" : got.join();
                if (sector) { sectors.push(q); } if (full) { fulls.push(q); } asked.add(name);
                if (/^[A-Z]{1,2} ?\d{1,2}[A-Z]$/i.test(q.trim()) && got[0] !== "BT") { const of = subs.get(got[0]) || subs.set(got[0], new Map()).get(got[0]), id = q.toUpperCase().replace(/\s/g, ""); if (!of.has(id)) { of.set(id, name); } }
                const span = q.toUpperCase().match(/^([A-Z]{1,2}) ?(\d+)\D+(\d+)$/), gone = span && !part ? TINY.filter((t) => t.startsWith(span[1]) && t.slice(2) >= +span[2] && t.slice(2) <= +span[3]) : [];
                if (gone.length) { bad.push(`${q}: ${gone.join(", ")} ${gone.length === 1 ? "is a small island and is" : "are small islands and are"} not on the map`); }
                for (const d of got) { const e = entries.get(d) || entries.set(d, new Map()).get(d); if (!e.has(name + "\n" + id)) { e.set(name + "\n" + id, [name, part ? null : new Set(got)]); } }
            }
        }
        // An entry wins over a wider one only if the wider one holds all its districts. A full postcode or a sector is a part of a district, so it is the weakest.
        const inside = (a, b) => a.size < b.size && [...a].every((x) => b.has(x));
        for (const [d, m] of entries) {
            const all = [...m.values()], whole = all.filter((e) => e[1]), top = whole.length ? whole.filter((e) => !whole.some((f) => inside(f[1], e[1]))) : all, won = new Set(top.map((e) => e[0]));
            owner.set(d, top[0][0]);
            if (won.size > 1) { clash[d] = won; } else { const o = all.find((e) => !won.has(e[0])); if (o) { inner[d] = [o[0], !o[1]]; } }
        }
        const why = ", because the district is the smallest unit", some = (list, one, many) => { if (list.length) { bad.push((list.length === 1 ? `${list[0]} is a ${one} and is drawn as its whole district` : `${list.length} ${many}, such as ${list[0]}, are drawn as their whole districts`) + why); } };
        some(sectors, "postcode sector", "postcode sectors"); some(fulls, "full postcode", "full postcodes");
        const parts = [...subs].sort((a, b) => order(a[0], b[0])), torn = ([, of]) => new Set(of.values()).size > 1, one = parts.filter((p) => !torn(p)).flatMap(([d, of]) => [...of.keys()].map((q) => [q, d]));
        if (one.length) { bad.push((one.length === 1 ? `${one[0][0]} is drawn as all of ${one[0][1]}` : `${one.length} codes with a letter at the end, such as ${one[0][0]}, are drawn as their whole districts, such as ${one[0][1]}`) + why); }
        for (const [d, of] of parts.filter(torn)) { bad.push(`${[...of].map(([q, t]) => `${q} (${t})`).join(", ")} are all in ${d}, and a district cannot be split, so all of ${d} is drawn as ${owner.get(d)}`); }
        const left = new Set(owner.values()), lost = [...asked].filter((t) => !left.has(t));
        if (lost.length) { bad.push(`Not on the map: ${lost.join(", ")}, because all the districts went to other territories`); }
        return { owner, colour, clash, inner, bad };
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
        for (const d of Object.keys(r.inner).sort(order)) { const t = r.owner.get(d), [o, part] = r.inner[d], id = JSON.stringify([t, o, part]); if (!pairs.has(id)) { pairs.set(id, [t, o, [], part]); } pairs.get(id)[2].push(d); }
        return [...pairs.values()].map(([t, o, ds, part]) => `${ranges(ds, by)} ${ds.length === 1 ? "is" : "are"} drawn as ${t}, because ${part ? `the list gives ${o} only a part of ${ds.length === 1 ? "it" : "each"}` : `${ds.length === 1 ? "that entry is" : "those entries are"} more exact than the one for ${o}`}`);
    }
    /* The areas a text may need, before anything is loaded. */
    const wanted = (text, areas) => { const seen = new Set(text.toUpperCase().match(/(?<![A-Z])[A-Z]{1,2}(?![A-Z])/g) || []); return areas.filter((a) => seen.has(a) && a !== "BT"); };
    function check(text, by) {
        const got = layout(text, by);
        if (got.why) { return got; }
        const r = assign(got.records, by), names = [...new Set(r.owner.values())]; r.bad = [...got.notes, ...r.bad];
        if (!names.length) { return { why: "No line has both a postcode and a territory.", key: "empty", bad: r.bad }; }
        const used = new Set([...r.owner.keys()].map(area)), free = [...used].flatMap((a) => by[a] || []).filter((d) => !r.owner.has(d));
        const notes = Object.keys(r.clash).sort(order).map((d) => `In two territories: ${d} (${[...r.clash[d]].sort().join(", ")}); drawn as ${r.owner.get(d)}`)
            .concat(exceptions(r, by), r.bad.filter((b) => b !== got.how));
        if (used.has("BT")) { notes.push("Northern Ireland (BT) is not in this quick preview, but it will be on the finished map"); }
        if (free.length) { notes.push(`Not given to any territory, in the same postcode areas: ${ranges(free, by)}`); }
        return { ...r, names, notes, how: got.how, letter: letter(got.records, r, by) };
    }

    /* The difference of two colours for the eye (distance in CIE Lab): under 10 two neighbours look the same. */
    const lab = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((q) => (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4)), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
    const differ = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

    /* maps: {area: decoded file}. Every file has its own scale; fit = [k, x0, y0] puts it on the British grid. */
    function draw(r, maps, room = [960, 1000]) { // room: the width and height on the screen, for names of a readable size
        const on = Object.entries(maps).filter(([a]) => [...r.owner.keys()].some((d) => area(d) === a)); if (!on.length) { return null; }
        const spots = [], grid = (m, x, y) => [(x - m.fit[1]) / m.fit[0], (m.fit[2] - y) / m.fit[0]];
        for (const [, m] of on) { for (const f of m.f) { const a = grid(m, f.box[0], f.box[3]), b = grid(m, f.box[2], f.box[1]), c = f.c ? grid(m, f.c[0], f.c[1]) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; spots.push({ d: f.i, box: [...a, ...b], c, t: r.owner.get(f.i), k: f.c ? [...c, f.c[2] / m.fit[0]] : null }); } }
        const mine = spots.filter((s) => s.t), side = (i, f) => mine.reduce((v, s) => f(v, s.box[i]), mine[0].box[i]), pad = Math.max(side(2, Math.max) - side(0, Math.min), side(3, Math.max) - side(1, Math.min)) * 0.03;
        const x0 = side(0, Math.min) - pad, y0 = side(1, Math.min) - pad, x1 = side(2, Math.max) + pad, y1 = side(3, Math.max) + pad, k = Math.min(960 / (x1 - x0), 1000 / (y1 - y0)), W = Math.round((x1 - x0) * k), H = Math.round((y1 - y0) * k);
        const fill = {}, near = {};
        if (r.names.length > PALETTE.length || Object.keys(r.colour).length) { for (let i = 0; i < mine.length; i++) { for (let j = i + 1; j < mine.length; j++) { const a = mine[i], b = mine[j]; if (a.t !== b.t && a.box[0] < b.box[2] && b.box[0] < a.box[2] && a.box[1] < b.box[3] && b.box[1] < a.box[3]) { (near["=" + a.t] ||= new Set()).add(b.t); (near["=" + b.t] ||= new Set()).add(a.t); } } } }
        for (const t of r.names) { if (r.colour["=" + t]) { fill["=" + t] = r.colour["=" + t]; } }
        for (const t of r.names) {
            if (fill["=" + t]) { continue; }
            const taken = [...(near["=" + t] || [])].map((u) => fill["=" + u]).filter(Boolean), close = (c) => Math.max(0, 15 - Math.min(99, ...taken.map((v) => differ(c, v)))), count = (c) => Object.values(fill).filter((v) => differ(c, v) < 8).length;
            fill["=" + t] = PALETTE.map((c, i) => [close(c), count(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])[0][3];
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
        const marks = spots.filter((s) => s.k).map((s) => ({ d: s.d, x: (s.k[0] - x0) * k, y: (y1 - s.k[1]) * k, f: s.k[2] * k, mine: Boolean(s.t) })); // where the code of each district can stand, and how large
        return { svg: o.join("") + "</svg>", fill, left, marks };
    }
    /* The list for an email or a file: only the columns that were read, so names of customers and phone numbers stay in the browser. Mail programs turn tabs into spaces, so the columns are parted by semicolons.
       Lines of one territory are joined when the joined list still gives the same map. */
    function letter(records, r, by) {
        const quote = (c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c), fine = ([, code, terr, hex]) => terr && terr !== "0" && (!hex || HEX.test(hex)) && pieces(code, by).length && pieces(code, by).every((q) => Array.isArray(q[1]));
        const write = (list) => { const hue = list.some((q) => q[2]); return [`Postcode;Territory${hue ? ";Colour" : ""}`, ...list.map((q) => q.slice(0, q[2] ? 3 : 2).map(quote).join(";"))].join("\n"); };
        const join = (far) => {
            const out = [], at = new Map(); let last = "";
            for (const q of records.filter((v) => v[1] || v[2])) {
                const id = q[2].replace(/\s+/g, " ").toLowerCase(), old = fine(q) && (far || last === id) ? at.get(id) : null; last = id;
                if (old) { old[0].add(q[1].replace(/\s*[;\n]\s*/g, ", ")); old[2] = q[3] || old[2]; } else { const row = [new Set([fine(q) ? q[1].replace(/\s*[;\n]\s*/g, ", ") : q[1]]), q[2], q[3] || ""]; out.push(row); if (fine(q)) { at.set(id, row); } else { last = ""; } }
            }
            return write(out.map((q) => [[...q[0]].join(", "), q[1], q[2]]));
        };
        const facts = (v) => JSON.stringify([[...v.owner].sort(), Object.entries(v.colour).sort(), Object.entries(v.inner).sort(), Object.entries(v.clash).map(([d, q]) => [d, [...q].sort()]).sort()]);
        for (const text of [join(true), join(false), write(records.filter((q) => q[1] || q[2]).map((q) => q.slice(1)))]) { const got = layout(text, by); if (!got.why && facts(assign(got.records, by)) === facts(r)) { return text; } }
        return ""; // a very unusual list: the visitor attaches it instead
    }
    /* The same list for a spreadsheet: commas instead of semicolons. */
    const csv = (text) => split(text, ";")[0].map((r) => r.cells.map((c) => (/[,"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";
    /* A list written from a map that was changed by clicking: one line for each territory, in the given order. */
    function compose(owner, names, colour, by) {
        const cell = (c) => (/[,"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
        return names.map((t) => [t, [...owner].filter((q) => q[1] === t).map((q) => q[0])]).filter((q) => q[1].length).map(([t, ds]) => [ranges(ds, by).replace(/all of /g, ""), t, ...(colour["=" + t] ? [colour["=" + t]] : [])].map(cell).join(", ")).join("\n");
    }
    return { codes, pieces, csv, layout, assign, ranges, wanted, check, compose, draw, area, esc, CREDIT };
})();
if (typeof module !== "undefined") { module.exports = TERRITORY; }
if (typeof document !== "undefined") {
    const $ = (id) => document.getElementById(id), AREAS = $("try").dataset.areas.split(" "), files = {}, T = TERRITORY;
    const load = (a) => (files[a] ||= fetch(`/uk-postcode-map/d/${a}.json`).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(ZIP3.decode).catch((e) => { delete files[a]; throw e; }));
    window.TERRITORY_FILE = load; const tell = (detail) => { window.TERRITORY_NOW = detail; document.dispatchEvent(new CustomEvent("territories", { detail })); }; // order.js draws the finished map; it may load after the first list was read, so the last one is also kept
    const item = (text, colour) => { const li = document.createElement("li"); if (colour) { const i = document.createElement("i"); i.style.background = colour; li.append(i); } li.append(text); return li; };
    /* RFC 6068: line breaks in a mail link are %0D%0A. */
    const link = (s) => `mailto:support@geoteam.app?subject=${encodeURIComponent("Territory map")}&body=${encodeURIComponent(("Title of the map:\nPaper size (A4 to A0):\n\n" + s).replace(/\n/g, "\r\n"))}`, ATTACH = "My list is attached (postcode, territory).\n";
    /* Changing the map by clicking. The text box stays the only list: every click writes it again and the map is drawn from it. */
    let now = null, hand = "", fresh = []; // hand: the territory that a click gives a district to ("" takes it away); fresh: added territories without districts yet
    function brush(pic) {
        fresh = fresh.filter((t) => !now.r.names.includes(t)); const names = [...now.r.names, ...fresh]; if (!names.includes(hand) && hand !== null) { hand = names[0]; }
        $("chips").replaceChildren(...[...names, null].map((t) => {
            const b = document.createElement("button"), i = document.createElement("i"); b.type = "button"; b.setAttribute("aria-pressed", String(hand === t)); i.style.background = t === null ? "#e6e9ed" : (pic && pic.fill["=" + t]) || "#fff"; b.append(i, t === null ? "No territory" : t);
            b.addEventListener("click", () => { hand = t; for (const q of $("chips").children) { q.setAttribute("aria-pressed", String(q === b)); } }); return b;
        }));
        $("brush").hidden = false;
    }
    /* The codes of the districts, where they can be read at the size on the screen, and buttons to look closer. While the visitor clicks, the view stays. */
    let view = null, still = false, whole = "";
    function codes() {
        const s = $("map").querySelector("svg"); if (!s || !last) { return; } const v = s.getAttribute("viewBox").split(" ").map(Number), px = Math.min($("map").clientWidth / v[2], (innerHeight * 0.85) / v[3]); s.querySelector("#codes")?.remove(); if (!(px > 0)) { return; }
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.id = "codes"; g.setAttribute("text-anchor", "middle"); g.setAttribute("fill", "#1d2126"); g.setAttribute("pointer-events", "none");
        for (const q of last.marks) { const size = Math.min(12, q.f * px); if (size < 8 || q.x < v[0] || q.y < v[1] || q.x > v[0] + v[2] || q.y > v[1] + v[3]) { continue; } const e = document.createElementNS("http://www.w3.org/2000/svg", "text"); e.setAttribute("x", q.x.toFixed(2)); e.setAttribute("y", (q.y + (size / px) * 0.35).toFixed(2)); e.setAttribute("font-size", (size / px).toFixed(2)); e.textContent = q.d; g.append(e); }
        s.insertBefore(g, s.querySelector("text")?.parentNode || null);
    }
    function move(z, dx, dy) {
        const s = $("map").querySelector("svg"); if (!s || !last) { return; } const v = s.getAttribute("viewBox").split(" ").map(Number); let cx = v[0] + v[2] * (0.5 + dx), cy = v[1] + v[3] * (0.5 + dy);
        if (z < 1 && !view) { const p = last.marks.filter((q) => q.mine), mid = (i) => p.map((q) => q[i]).sort((a, b) => a - b)[Math.floor(p.length / 2)]; if (p.length) { cx = mid("x"); cy = mid("y"); } } // the first step goes to where the districts are most crowded
        view = [cx - (v[2] * z) / 2, cy - (v[3] * z) / 2, v[2] * z, v[3] * z]; s.setAttribute("viewBox", view.map((q) => q.toFixed(2)).join(" ")); codes();
    }
    function give(ds) {
        const owner = new Map(now.r.owner), names = [...now.r.names, ...fresh], one = ds.length === 1 && hand !== null && owner.get(ds[0]) === hand; // a second click takes the district away again
        for (const d of ds) { if (hand === null || one) { owner.delete(d); } else { owner.set(d, hand); } }
        const text = T.compose(owner, names, now.r.colour, now.by), got = text && T.check(text, now.by);
        if (!text) { $("say").textContent = "The map needs at least one district with a territory."; return; }
        if (got.why) { $("say").textContent = `The name “${hand}” cannot be used: it looks like a postcode or a heading.`; return; }
        if (hand !== null && !got.names.includes(hand) && !fresh.includes(hand)) { fresh.push(hand); } // a territory that lost its last district stays on the buttons
        $("say").textContent = ""; $("example").textContent = ""; $("data").value = text; still = ds.length < 1 || ds.every((d) => now.r.owner.has(d)); run();
    }
    async function start(a) {
        const old = $("data").value.trim(); if (!a) { return; }
        if (now && [...now.r.owner.keys()].some((d) => T.area(d) === a)) { $("say").textContent = `${a} is already on the map.`; return; }
        if (old && !now) { $("say").textContent = "Please correct or clear the list first."; return; }
        try { const m = await load(a); if (now) { now.by[a] = m.f.map((f) => f.i).sort((x, y) => x.slice(a.length) - y.slice(a.length)); hand = hand === null ? now.r.names[0] : hand; give(now.by[a].length > 1 ? now.by[a] : now.by[a].slice()); } else { hand = "Territory 1"; fresh = ["Territory 2"]; $("data").value = `${a}, Territory 1`; $("example").textContent = `All of ${a} is in Territory 1. Choose Territory 2 above the map and click the districts that belong to it.`; await run(); hand = "Territory 2"; if (now) { brush(last); } } $("area").value = ""; } catch (e) { $("say").textContent = "The borders could not be loaded. Please try again."; }
    }
    let last = null, timer, want = 0, list = "", seen = ""; // list: the columns that were read, for the form, the email, the clipboard and the file; seen: the text they were read from
    const clear = () => { $("map").replaceChildren(); $("legend").replaceChildren(); $("notes").replaceChildren(); $("read").textContent = ""; $("copied").textContent = ""; $("order").hidden = true; $("brush").hidden = true; now = null; list = ""; tell(null); };
    /* mode: "in" – the list is in the email, "attach" – it is too long for a link, "ask" – we could not read it. */
    function order(mode, href) {
        const form = Boolean(list) && list.length <= 50000; $("ask").hidden = !form; $("mail").hidden = form; $("sent").textContent = ""; // longer lists are attached to an email
        $("send").href = href; $("send").textContent = mode === "in" ? "Email this list to us" : mode === "attach" ? "Write to us and attach your list" : "Email us the list as it is"; $("us").open = !list; $("tools").hidden = !list;
        $("how").textContent = mode === "in" ? "Your list is already in the email, with only the columns used here." : mode === "attach" ? "Your list is too long for an email link. Copy it and paste it into the email, or save it and attach the file. It has only the columns used here." : "We can read most layouts. Please attach the file, without names or phone numbers of your customers.";
        if (form) { $("how").textContent = "You can also send the list from your own mail program: copy or save it here."; }
        $("order").hidden = false;
    }
    async function run() {
        const text = $("data").value, id = ++want;
        if (!text.trim()) { $("result").textContent = ""; clear(); return; }
        const need = T.wanted(text, AREAS), maps = {}; if (need.some((a) => !files[a])) { $("result").textContent = "Loading the borders…"; }
        try { const got = await Promise.all(need.map(load)); need.forEach((a, i) => { maps[a] = got[i]; }); } catch (e) { if (id === want) { clear(); $("result").textContent = "The borders could not be loaded. Please try again, or email us the list."; } return; }
        if (id !== want) { return; } // the list was changed meanwhile
        const by = Object.fromEntries(need.map((a) => [a, maps[a].f.map((f) => f.i).sort((x, y) => x.slice(a.length) - y.slice(a.length))])), r = T.check(text, by);
        clear();
        if (r.why) { $("result").textContent = r.why; $("notes").replaceChildren(...(r.bad || []).slice(0, 100).map((b) => item(b))); if (r.key !== "nocode" || text.trim().includes("\n")) { order("ask", link(ATTACH)); } return; }
        const pic = T.draw(r, maps, [$("map").clientWidth, window.innerHeight * 0.85]), own = {}; for (const [d, t] of r.owner) { (own["=" + t] ||= []).push(d); }
        $("result").textContent = `${r.owner.size.toLocaleString("en-GB")} district${r.owner.size === 1 ? "" : "s"} in ${r.names.length} territor${r.names.length === 1 ? "y" : "ies"}.${pic && pic.left ? ` ${pic.left} name${pic.left === 1 ? " does" : "s do"} not fit on this small preview and ${pic.left === 1 ? "is" : "are"} only in the legend.` : ""}`;
        if (pic) { $("map").innerHTML = pic.svg + '<div id="tip" hidden></div>'; }
        $("legend").replaceChildren(...r.names.map((t) => { const li = item(`${t} (${own["=" + t].length}) `, pic ? pic.fill["=" + t] : "#e6e9ed"), s = document.createElement("span"); s.textContent = T.ranges(own["=" + t], by); li.append(s); return li; }));
        $("read").textContent = `${r.how}.`;
        $("notes").replaceChildren(...r.notes.slice(0, 100).map((b) => item(b)), ...(r.notes.length > 100 ? [item(`and ${r.notes.length - 100} more`)] : []));
        now = { r, by }; last = pic; brush(pic); const at = pic ? pic.svg.slice(0, 120).match(/viewBox="[^"]+"/)[0] + pic.marks[0]?.x : ""; if (!still || at !== whole) { view = null; } still = false; whole = at; // a different extent moves everything if (view && $("map").querySelector("svg")) { $("map").querySelector("svg").setAttribute("viewBox", view.map((q) => q.toFixed(2)).join(" ")); } codes();
        list = r.letter; seen = text; const full = link("My list:\n" + list + "\n"), fits = Boolean(list) && full.length < 1900; // long mailto links are cut by some mail programs
        order(fits ? "in" : "attach", fits ? full : link(ATTACH)); tell({ r, by, text });
    }
    for (const b of $("move").querySelectorAll("button")) { b.addEventListener("click", () => move(...b.dataset.go.split(" ").map(Number))); }
    $("area").addEventListener("change", () => start($("area").value));
    $("more").addEventListener("submit", (e) => {
        e.preventDefault(); const t = $("name").value.replace(/\s+/g, " ").trim(), low = t.toLowerCase(); if (!t || !now) { return; }
        const had = [...now.r.names, ...fresh].find((q) => q.toLowerCase() === low); if (!had) { const any = [...now.r.owner.keys()][0], got = T.check(T.compose(new Map([[any, t]]), [t], {}, now.by), now.by); if (got.why || got.names[0] !== t) { $("say").textContent = "Please choose another name: this one looks like a postcode or a heading."; return; } fresh.push(t); }
        hand = had || t; $("name").value = ""; $("say").textContent = `Now click the districts that belong to ${hand}.`; brush(last);
    });
    /* A mouse can also be dragged over several districts; on a touch screen a drag scrolls the page, so there it is one tap for one district. */
    const spot = (e) => { const p = document.elementFromPoint(e.clientX, e.clientY), t = p && p.getAttribute && p.closest("#map") && p.getAttribute("data-t"); return t ? [p, t.split(":")[0]] : null; }; let over = null;
    $("map").addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0 && now) { const q = spot(e); if (q) { over = new Map([[q[1], q[0]]]); e.preventDefault(); } } });
    addEventListener("pointermove", (e) => { if (over && e.buttons & 1) { const q = spot(e); if (q && !over.has(q[1])) { over.set(q[1], q[0]); for (const p of over.values()) { p.style.fillOpacity = 0.4; } } } });
    addEventListener("pointerup", () => { if (over) { const ds = [...over.keys()]; over = null; if (now) { give(ds); } } });
    $("map").addEventListener("click", (e) => { if (e.pointerType !== "mouse" && e.isTrusted && now) { const q = spot(e); if (q) { give([q[1]]); } } });
    $("data").addEventListener("input", () => { fresh = []; $("say").textContent = ""; clearTimeout(timer); timer = setTimeout(run, 300); });
    $("ask").addEventListener("submit", async (e) => {
        e.preventDefault(); const f = e.target, set = f.querySelector("fieldset"), say = (s) => { $("sent").textContent = s; }, email = f.email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say("Please enter a valid email address."); f.email.focus(); return; }
        if (!list || $("data").value !== seen) { say("The list has just changed. Please look at the new map and send it again."); return; }
        const d = new FormData(f); d.append("access_key", f.dataset.key); d.append("subject", "Territory map request"); d.append("from_name", "Territory map form"); d.append("rows", list.split("\n").length); d.append("list", list);
        set.disabled = true; say("Sending…");
        try {
            const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { Accept: "application/json" }, body: d }); if (!r.ok || !(await r.json()).success) { throw new Error(r.status); }
            f.reset(); say(`Thank you, we have your list. The preview will come to ${email} within two working days. Please check your spam folder too.`);
        } catch (err) { say("Something went wrong and your list was not sent. Please try again, or save the list and email it to support@geoteam.app."); }
        set.disabled = false;
    });
    $("copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(list); $("copied").textContent = "Copied."; } catch (e) { $("copied").textContent = "Your browser did not allow copying. Please save the list instead."; } });
    $("save").addEventListener("click", () => { const u = URL.createObjectURL(new Blob(["\ufeff" + T.csv(list)], { type: "text/csv" })), a = document.createElement("a"); a.href = u; a.download = "territory-list.csv"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); });
    $("sample").addEventListener("click", async () => { try { const r = await fetch("yorkshire-territory-list.csv"); if (!r.ok) { throw new Error(r.status); } $("data").value = (await r.text()).replace(/^\ufeff/, ""); run(); } catch (e) { $("result").textContent = "The sample could not be loaded."; } });
    $("map").addEventListener("pointermove", (e) => {
        const t = e.target.getAttribute && e.target.getAttribute("data-t"), tip = $("tip"); if (!tip) { return; }
        tip.hidden = !t; if (!t) { return; }
        const box = $("map").getBoundingClientRect(); tip.textContent = t; tip.style.left = Math.max(0, Math.min(e.clientX - box.left + 12, box.width - tip.offsetWidth - 4)) + "px"; tip.style.top = e.clientY - box.top + 14 + "px";
    });
    $("map").addEventListener("pointerleave", () => { if ($("tip")) { $("tip").hidden = true; } });
    try { const s = sessionStorage.getItem("territory-list"); if (s) { sessionStorage.removeItem("territory-list"); $("data").value = s; } } catch (e) { /* no storage in this browser */ } // the list comes from the free postcode map
    /* From the page of one postcode area (?area=TN): an example that cuts the area in two halves, one district on a line, easy to change. */
    const from = (new URLSearchParams(location.search).get("area") || "").toUpperCase();
    if (!$("data").value.trim() && from === "LONDON") {
        $("data").value = "N, North\nNW, North\nE, East\nEC, Central\nWC, Central\nSE, South\nSW, South\nW, West"; $("example").textContent = "This is an example: inner London cut in five. Change the names, use districts such as SW1 or E14, or paste your own list.";
    } else if (!$("data").value.trim() && from !== "BT" && AREAS.includes(from)) {
        load(from).then((m) => {
            if ($("data").value.trim() || !m.f.length) { return; }
            const mid = m.f.map((f) => ({ d: f.i, p: [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2] })), wide = (i) => Math.max(...mid.map((q) => q.p[i])) - Math.min(...mid.map((q) => q.p[i])), way = wide(0) >= wide(1) ? 0 : 1;
            const first = new Set(mid.slice().sort((a, b) => a.p[way] - b.p[way]).slice(0, Math.ceil(mid.length / 2)).map((q) => q.d)), team = way ? ["North team", "South team"] : ["West team", "East team"];
            $("data").value = mid.map((q) => q.d).sort((a, b) => a.slice(from.length) - b.slice(from.length)).map((d) => `${d}, ${team[first.has(d) ? 0 : 1]}`).join("\n"); $("example").textContent = `This is an example: the ${from} districts cut in two. Change the names, or paste your own list.`; run();
        }).catch(() => { /* the empty box stays */ });
    }
    if ($("data").value.trim()) { run(); } // the browser may keep the text after a reload
}
