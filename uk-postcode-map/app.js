"use strict";
/* Both UK postcode pages. The start map is in <main data-view>: UK (areas), LONDON (districts) or the letters of one area. */
(() => {
    const $ = (id) => document.getElementById(id), HOME = "/uk-postcode-map/", START = $("map").dataset.view, AREAS = $("map").dataset.areas.split(" ");
    const { LONDON, INNER } = UKMAP, files = {}; // INNER: the eight inner areas of the London map
    let m, view, data = null, timer, want = 0;
    const url = (v) => (v === "UK" ? HOME + "uk.json" : v === "LONDON" || v === "INNER" ? "/london-postcode-map/london.json" : `${HOME}d/${v}.json`);
    const load = (v) => (files[v] ||= fetch(url(v)).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then((j) => { const d = ZIP3.decode(j); return v === "INNER" ? UKMAP.inner(d) : d; }).catch((e) => { delete files[v]; throw e; }));
    const name = () => $("view").selectedOptions[0].text, width = () => Math.max(320, $("map").clientWidth);
    const options = (px) => ({ labels: $("labels").checked, fill: data && data.fill, legend: data ? data.legend : [], view: m.view, px, min: 9, credit: UKMAP.CREDIT, title: `Postcode map: ${name()}${data ? ", coloured by your list. The totals are in the table below." : ""}` });
    function draw() { $("map").innerHTML = ZIP3.svg(m, options(width())) + '<div id="tip" hidden></div>'; hint(); }
    /* On a phone some labels have no room. Say so, and how to read them. */
    function hint() {
        const shown = new Set([...document.querySelectorAll("#map text")].map((t) => t.textContent)), n = $("labels").checked ? m.f.filter((r) => !shown.has(r.i)).length : 0; let p = $("hint");
        if (!p) { p = cell("p", ""); p.id = "hint"; p.className = "text small"; $("map").after(p); }
        p.hidden = !n; p.textContent = n ? `${n} ${n === 1 ? "code does" : "codes do"} not fit on this screen. ${view === "UK" ? "They are all in the table below." : "Tap or point at a district to see its code, or open the PDF."}` : "";
    }
    const cell = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
    /* The totals are also in the table, largest first, for keyboards, touch screens and screen readers. */
    function table() {
        const has = (r) => Number(Boolean(data) && r.i in data.sums), list = m.f.map((r, n) => [r, n]);
        if (data) { list.sort(([a, x], [b, y]) => has(b) - has(a) || (data.sums[b.i] || 0) - (data.sums[a.i] || 0) || x - y); }
        $("list").replaceChildren(...list.map(([r]) => {
            const tr = document.createElement("tr");
            tr.append(cell("td", r.i), cell("td", r.n.slice(r.i.length + 1)), cell("td", m.b ? m.b[r.i].join(", ") : ""), cell("td", r.k ? (view === "UK" ? r.c5 : r.k).toLocaleString("en-GB") : ""), cell("td", has(r) ? data.show(data.sums[r.i]) : ""));
            return tr;
        }));
        $("listing").classList.toggle("sums", Boolean(data)); $("listing").classList.toggle("boroughs", Boolean(m.b));
        $("first").textContent = view === "UK" ? "Area" : "District"; $("second").textContent = view === "UK" ? "Main town" : "Places"; $("count").textContent = `${m.f.length} ${view === "UK" ? "postcode areas" : "postcode districts"}: ${name()}`;
    }
    /* A line of a territory list: a postcode, an area or a range together with a name, and no number at the end: "LS1-LS8<tab>Tom", "Tom<tab>LS1", "BD North team".
       "Team 1" in its own cell is a name; "LS1 Leeds 45" without cells is a sales figure. */
    function named(line) {
        const code = /(?<![A-Za-z0-9])[A-Za-z]{1,2}\d{1,2}[A-Za-z]?(?:\s*\d[A-Za-z]{2})?(?![A-Za-z0-9])/g, has = (c) => c.search(code) >= 0, text = line.trim(), sep = /[\t;,]/.exec(text) && ["\t", ";", ","].find((s) => text.includes(s));
        const words = (c) => c.replace(code, " ").replace(/\b(and|to)\b/gi, " ").split(/[\s;,/&+–-]+/).filter((w) => /\p{L}/u.test(w) && !AREAS.includes(w)), bare = (c) => AREAS.includes(c.toUpperCase());
        const cells = sep ? text.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")).filter(Boolean) : [text], last = cells[cells.length - 1] || "", postcodes = (c) => bare(c) || (!words(c).length && (has(c) || /[A-Z]/.test(c)));
        if (/^[£€$-]*\d[\d.,\s]*%?$/.test(last)) { return false; }
        if (cells.some(postcodes) && cells.some((c) => !postcodes(c) && /\p{L}/u.test(c))) { return true; }
        if (cells.length === 2 && cells.every(postcodes) && bare(cells[1]) && !/\d/.test(cells[1])) { return true; } // territories called by two letters: "LS<tab>AB"
        return (has(text) || AREAS.includes(text.split(/[\s;,]/)[0])) && words(text).some((w) => /\p{L}{2}/u.test(w)) && (!/\s[£€$]?\d[\d.,]*\s*%?$/.test(text) || /(^|\s)(team|rep|territory|region|zone|area|group|patch|route|branch|depot|driver|van) \d{1,3}$/i.test(text));
    }
    function read() {
        const text = $("data").value, kind = UKMAP.kind(view === "UK" ? "area" : "district", AREAS, view === "LONDON" ? LONDON : view === "INNER" ? INNER : [view]), r = text.trim() ? ZIP3.read(m, text, kind) : null, n = r ? Object.keys(r.sums).length : 0;
        data = r && r.used ? { ...r, ...ZIP3.classes(r.sums) } : null;
        $("result").textContent = !r ? "" : `${ZIP3.show(r.used)} of ${ZIP3.show(r.rows)} rows are on this map, in ${n} ${view === "UK" ? "area" : "district"}${n === 1 ? "" : "s"}. ${r.counted ? "Rows are counted, because there is no second column." : `Total: ${(data ? data.show : ZIP3.show)(r.total)}.`}${r.out ? ` ${ZIP3.show(r.out)} ${r.out === 1 ? "row is" : "rows are"} outside this map.` : ""}${r.bad.length ? ` Left out: ${r.bad.length}.` : ""} ${r.note}`.trim();
        $("bad").replaceChildren(...(r ? r.bad.slice(0, 100) : []).map(([i, line, why]) => cell("li", `Line ${i}: ${line.slice(0, 60)} (${why})`)));
        // Names instead of numbers after the postcodes: that is a list of territories, and another page draws it. The list goes there inside this browser.
        const lines = text.split(/\r?\n/).filter((l) => l.trim()), words = lines.filter(named).length;
        if (words > 1 && words * 2 >= lines.length) {
            const a = document.createElement("a"); a.href = "/postcode-territory-map/#try"; a.textContent = "See it as a map of territories";
            a.addEventListener("click", () => { try { sessionStorage.setItem("territory-list", text); } catch (e) { /* the page opens without the list */ } });
            $("result").append(" Does your list hold names, such as sales reps? ", a, ".");
        }
        table(); draw();
    }
    async function show(v) {
        const id = ++want; let map;
        try { map = await load(v); } catch (e) { if (id === want && m) { $("view").value = view; $("result").textContent = "This map could not be loaded. Please try again."; } if (!m) { throw e; } return; }
        if (id !== want) { return; } // another map was chosen meanwhile
        m = map; view = v; $("map").style.aspectRatio = m.view ? `${m.view[2]}/${m.view[3]}` : `${m.w}/${m.h}`; read();
    }
    const go = (href, file) => { const a = document.createElement("a"); a.href = href; a.download = file; document.body.append(a); a.click(); a.remove(); }, file = () => `postcode-map-${view.toLowerCase()}`;
    function svgFile() { const u = URL.createObjectURL(new Blob([ZIP3.svg(m, { ...options(1200), min: 0 })], { type: "image/svg+xml" })); go(u, file() + ".svg"); setTimeout(() => URL.revokeObjectURL(u), 5000); }
    function pngFile() {
        const text = ZIP3.svg(m, { ...options(1200), min: 0 }), box = /viewBox="([^"]+)"/.exec(text)[1].split(" ").map(Number), w = 2400, h = Math.round((w * box[3]) / box[2]), img = new Image();
        img.onload = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); go(c.toDataURL("image/png"), file() + ".png"); };
        img.onerror = () => { $("result").textContent = "This browser could not make the PNG. The SVG button still works."; };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text.replace("<svg ", `<svg width="${w}" height="${h}" `));
    }
    const SAMPLE = { UK: "Postcode\tSales\nSW1A 1AA\t5400\nE14 5AB\t6100\nM1 1AE\t4700\nB2 4QA\t3900\nLS1 4DY\t2800\nG2 1DY\t3300\nEH1 1YZ\t2600\nCF10 1EP\t1900\nBS1 4ST\t2300\nL1 8JQ\t2500\nNE1 7RU\t1700\nBT1 5GS\t1200\nNR2 1TF\t900\nEX4 3SB\t1100\nCB2 1TN\t2100\nPO1 3AX\t800\n", LONDON: "Postcode\tSales\nSW1A 1AA\t5400\nE14 5AB\t6100\nEC1A 1BB\t4700\nW1A 0AX\t5200\nSE1 9SG\t3900\nN1 9GU\t3300\nNW1 6XE\t2600\nWC2N 5DU\t2800\nSW19 5AE\t1900\nE20 2ST\t1500\nCR0 1LH\t1100\nTW9 1DN\t900\nHA9 0WS\t1300\nBR1 1LU\t700\nKT1 1DN\t800\n" };
    const hash = location.hash.slice(1).toUpperCase(), first = [...$("view").options].some((o) => o.value === hash) ? hash : START;
    $("view").value = first;
    show(first).then(() => {
        $("tools").hidden = false; $("color").hidden = false; draw();
        $("view").addEventListener("change", () => { const v = $("view").value; history.replaceState(null, "", v === START ? location.pathname : "#" + v); show(v); });
        $("labels").addEventListener("change", draw);
        $("data").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(read, 250); });
        $("sample").addEventListener("click", () => { $("data").value = SAMPLE[view] || (view === "INNER" ? SAMPLE.LONDON : "Postcode\tSales\n" + m.f.map((r, n) => `${r.i}\t${900 + ((n * 37) % 23) * 210}`).join("\n")); read(); });
        $("svg").addEventListener("click", svgFile); $("png").addEventListener("click", pngFile);
        let w = width(); window.addEventListener("resize", () => { if (width() !== w) { w = width(); clearTimeout(timer); timer = setTimeout(draw, 200); } });
        const tell = (e) => {
            const id = e.target.getAttribute && e.target.getAttribute("data-z"), tip = $("tip"); if (!tip) { return; }
            if (!id) { tip.hidden = true; return; }
            const box = $("map").getBoundingClientRect(); tip.textContent = m.by[id].n + (data ? `: ${id in data.sums ? data.show(data.sums[id]) : "no data"}` : ""); tip.hidden = false;
            tip.style.left = Math.max(0, Math.min(e.clientX - box.left + 12, box.width - tip.offsetWidth - 4)) + "px"; tip.style.top = e.clientY - box.top + 14 + "px";
        };
        $("map").addEventListener("pointermove", tell); $("map").addEventListener("pointerdown", tell);
        $("map").addEventListener("pointerleave", (e) => { if ($("tip") && e.pointerType !== "touch") { $("tip").hidden = true; } });
        // From the map of the country to the districts of one area.
        $("map").addEventListener("click", (e) => { const id = e.target.getAttribute && e.target.getAttribute("data-z"); if (view === "UK" && id && [...$("view").options].some((o) => o.value === id)) { $("view").value = id; $("view").dispatchEvent(new Event("change")); } });
    }).catch(() => { $("result").textContent = ""; });
})();
