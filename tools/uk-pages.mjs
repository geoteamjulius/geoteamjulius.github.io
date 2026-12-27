// node tools/uk-pages.mjs  – writes /uk-postcode-map/ and /london-postcode-map/: label places, SVG, PNG and PDF files and both pages. Run after tools/uk-data.py and tools/uk-councils.py.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const root = path.resolve(import.meta.dirname, ".."), UK = path.join(root, "uk-postcode-map"), LON = path.join(root, "london-postcode-map"), req = createRequire(import.meta.url);
const Z = req("../3-digit-zip-code-map/map.js"), { CREDIT, inner } = req("../uk-postcode-map/uk.js"), esc = Z.esc, SITE = "https://geoteam.app";

// The largest label that fits fully inside each area.
const spans = (rings, y) => { const x = [], o = []; for (const p of rings) for (let i = 0; i < p.length - 1; i++) if ((p[i][1] > y) !== (p[i + 1][1] > y)) x.push(p[i][0] + ((y - p[i][1]) * (p[i + 1][0] - p[i][0])) / (p[i + 1][1] - p[i][1])); x.sort((a, b) => a - b); for (let i = 0; i + 1 < x.length; i += 2) o.push([x[i], x[i + 1]]); return o; };
const cross = (a, b) => a.flatMap((p) => b.map((q) => [Math.max(p[0], q[0]), Math.min(p[1], q[1])]).filter((s) => s[1] > s[0])), em = (t) => [...t].reduce((n, c) => n + (/\d/.test(c) ? 0.56 : c === "W" || c === "M" ? 0.92 : c === "I" ? 0.3 : 0.72), 0.1);
function fit(polys, f, t) {
    let best = null; const h = 0.75 * f, w = em(t) * f;
    for (const rings of polys) {
        const ys = rings[0].map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys); if (y1 - y0 < h) continue;
        for (let i = 0; i <= 30; i++) { const y = y0 + h / 2 + ((y1 - y0 - h) * i) / 30, s = [-0.5, -0.25, 0, 0.25, 0.5].map((j) => spans(rings, y + j * h)).reduce(cross); for (const [a, b] of s) if (b - a >= w && (!best || b - a > best[2])) best = [(a + b) / 2, y, b - a]; }
    }
    return best;
}
const SIZES = [16, 13, 11, 9, 7.5, 6, 5, 4, 3.3, 2.7, 2.2, 1.8, 1.5, 1.2];
function label(file) {
    const raw = JSON.parse(fs.readFileSync(file, "utf8")), m = Z.decode(structuredClone(raw)), none = [];
    m.f.forEach((r, i) => { for (const f of SIZES) { const p = fit(r.polys, f, r.i); if (p) { raw.f[i].c = r.c = [+p[0].toFixed(2), +p[1].toFixed(2), f]; return; } } delete raw.f[i].c; none.push(r.i); });
    fs.writeFileSync(file, JSON.stringify(raw)); return [m, none];
}
const [uk, noneUK] = label(path.join(UK, "uk.json")), [lon, noneL] = label(path.join(LON, "london.json")), one = {};
for (const r of uk.f) { const f = path.join(UK, "d", `${r.i}.json`); if (fs.existsSync(f)) one[r.i] = label(f); }
const T = [[uk, UK, "uk-postcode-area-map"], [lon, LON, "london-postcode-map"]].map(([m, dir, name]) => ({ m, dir, name, blank: Z.svg(m, { ids: true, prefix: "postcode", px: 960, credit: CREDIT, title: name }), labeled: Z.svg(m, { ids: true, prefix: "postcode", labels: true, px: 960, credit: CREDIT, title: name }) }));
const IN = inner(lon), innerSvg = Z.svg(IN, { ids: true, prefix: "postcode", labels: true, px: 960, view: IN.view, credit: CREDIT, title: "inner-london-postcode-map" }); fs.writeFileSync(path.join(LON, "inner-london-postcode-map-labelled.svg"), innerSvg);
for (const t of T) { fs.writeFileSync(path.join(t.dir, t.name + ".svg"), t.blank); fs.writeFileSync(path.join(t.dir, t.name + "-labelled.svg"), t.labeled); }

const old = fs.readFileSync(path.join(root, "tools/map-pages.mjs"), "utf8"), CSS = /const CSS = `([^`]+)`/.exec(old)[1], TOP = /const TOP = `([^`]+)`/.exec(old)[1], TOPCSS = /TOPCSS = "([^"]+)"/.exec(old)[1];
async function pictures() {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), "uk-")), port = 9300 + Math.floor(Math.random() * 600), sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}; let ws, id = 0;
    const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" }), pngs = [];
    try {
        let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
        ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (e) => { const d = JSON.parse(e.data); wait[d.id]?.(d.result || d); };
        const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), frame = (await send("Page.getFrameTree")).frameTree.frame.id;
        for (const { m, dir, name, blank, labeled } of T) for (const [s, svg, k] of [[".png", blank, 2], ["-labelled.png", labeled, 5]]) {
            const H = Math.ceil(+/viewBox="0 0 \S+ (\S+)"/.exec(svg)[1]), f = path.join(dir, name + s);
            await send("Emulation.setDeviceMetricsOverride", { width: m.w, height: H, deviceScaleFactor: k, mobile: false });
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><style>@page{size:${m.w}px ${H}px;margin:0}body{margin:0;background:#fff}svg{display:block;width:${m.w}px;height:${H}px}</style>${svg}` });
            await send("Runtime.evaluate", { expression: "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))", awaitPromise: true });
            fs.writeFileSync(f, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); pngs.push(f);
        }
        for (const [dir, name, svg] of [...T.map((t) => [t.dir, t.name, t.labeled]), [LON, "inner-london-postcode-map", innerSvg]]) { // A3, the way round that gives the larger map
            const [bw, bh] = /viewBox="\S+ \S+ (\S+) (\S+)"/.exec(svg).slice(1).map(Number), size = ([w, h]) => Math.min((w - 0.8) / bw, (h - 0.8) / bh) * 96, [w, h] = [[16.54, 11.69], [11.69, 16.54]].sort((a, b) => size(b) - size(a))[0], q = size([w, h]);
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><title>${name}</title><style>@page{size:${w}in ${h}in;margin:0}html,body{margin:0;height:${h - 0.02}in;overflow:hidden}body{display:grid;place-items:center}svg{width:${bw * q}px;height:${bh * q}px}</style>${svg}` });
            fs.writeFileSync(path.join(dir, name + ".pdf"), Buffer.from((await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true })).data, "base64"));
        }
    } finally { ws?.close(); ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
    await new Promise((ok) => spawn("py", ["-c", "import sys\nfrom PIL import Image\nfor p in sys.argv[1:]:\n    Image.open(p).convert('RGB').quantize(32, dither=Image.Dither.NONE).save(p, optimize=True)", ...pngs], { stdio: "inherit" }).on("close", ok));
}
if (!process.argv.includes("--no-pictures")) await pictures();
const csv = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
fs.writeFileSync(path.join(LON, "london-postcode-districts.csv"), "\ufeff" + [["district", "places", "boroughs", "postcodes"], ...lon.f.map((r) => [r.i, r.n.slice(r.i.length + 1), lon.b[r.i].join(", "), String(r.k)])].map((r) => r.map(csv).join(",")).join("\r\n") + "\r\n");

const LONDON = "E EC N NW SE SW W WC HA UB TW KT SM CR BR DA RM IG EN".split(" "), byArea = uk.f.filter((r) => one[r.i]), nDistricts = byArea.reduce((n, r) => n + one[r.i][0].f.length, 0), live = uk.f.reduce((n, r) => n + (r.c5 || 0), 0);
const OGL = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", num = (n) => n.toLocaleString("en-GB"), creator = { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` };
const select = (now) => `<select id="view"><option value="UK"${now === "UK" ? " selected" : ""}>United Kingdom, all areas</option><option value="LONDON"${now === "LONDON" ? " selected" : ""}>Greater London, districts</option><option value="INNER">Inner London (E to WC), districts</option><optgroup label="Districts of one area">${byArea.map((r) => `<option value="${r.i}">${esc(r.n)}</option>`).join("")}</optgroup></select>`;
const CREDITS = `<p class="text small">${esc(CREDIT)}. Used under the <a href="${OGL}">Open Government Licence v3.0</a>. The coast and Northern Ireland come from Natural Earth (public domain).</p>`;

function page(t) {
    const { m, dir, name } = t, L = t.view === "LONDON", at = (f) => `${SITE}${t.url}${f}`, kb = (f) => { const k = fs.statSync(path.join(dir, f)).size / 1024; return k > 1000 ? `${(k / 1024).toFixed(1)} MB` : `${Math.round(k)} KB`; };
    const FILES = [[`${name}.pdf`, L ? "Greater London, PDF, A3" : "PDF, A3", "application/pdf"], ...(L ? [["inner-london-postcode-map.pdf", "Inner London, PDF, A3", "application/pdf"]] : []), [`${name}-labelled.svg`, "Labelled SVG", "image/svg+xml"], [`${name}.svg`, "Blank SVG", "image/svg+xml"], [`${name}-labelled.png`, "Labelled PNG", "image/png"], [`${name}.png`, "Blank PNG", "image/png"], ...t.data];
    const ld = { "@context": "https://schema.org", "@graph": [
        { "@type": "Dataset", name: t.set, description: t.setText, url: SITE + t.url, license: OGL, isAccessibleForFree: true, creator, spatialCoverage: L ? "Greater London" : "United Kingdom", creditText: CREDIT, isBasedOn: "https://www.ordnancesurvey.co.uk/products/code-point-open", distribution: FILES.map(([f, n, encodingFormat]) => ({ "@type": "DataDownload", name: n, encodingFormat, contentUrl: at(f) })) },
        { "@type": "ImageObject", contentUrl: at(`${name}-labelled.png`), license: OGL, acquireLicensePage: SITE + t.url, creditText: CREDIT, creator, copyrightNotice: CREDIT }] };
    return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${t.title}</title>
<meta name="description" content="${t.desc}">
<link rel="canonical" href="${SITE}${t.url}">
<meta property="og:title" content="${t.title}">
<meta property="og:image" content="${at(`${name}.png`)}">
<link rel="icon" href="/img/logo-96.png">
<style>${CSS}${TOPCSS}
#map{position:relative;margin:12px 0 20px;aspect-ratio:${m.w}/${m.h}}#map svg,#map img{display:block;width:100%;height:auto}#map path[data-z]:hover{stroke:#1d2126}
#tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #c4c7c5;border-radius:6px;padding:4px 8px;font-size:14px;max-width:260px}#tip[hidden]{display:none}
#tools{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;font-size:16px}#tools[hidden]{display:none}#tools label{display:flex;gap:8px;align-items:center}
select,button,textarea{font:inherit;color:inherit;border:1px solid #8b949e;border-radius:6px;background:#fff;padding:6px 10px;max-width:100%}button{cursor:pointer;border-color:#1557a8;color:#1557a8}textarea{display:block;width:100%;max-width:720px;font-size:15px;margin:6px 0 10px}input[type=checkbox]{width:18px;height:18px;margin:0}
:focus-visible{outline:2px solid #1557a8;outline-offset:2px}#bad{font-size:15px;max-height:180px;overflow-y:auto}#bad:empty{display:none}.tall{max-height:520px;overflow:auto;border:1px solid #d5d9de;border-radius:6px;padding:0 14px}.tall thead th{position:sticky;top:0;background:#fff}#listing:not(.sums) :is(th,td):nth-child(5),#listing:not(.boroughs) :is(th,td):nth-child(3){display:none}
</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body>
${TOP}
<h1>${t.h1}</h1>
<p class="text">${t.intro}</p>
<div id="tools" hidden>
<label for="view">Show ${select(t.view)}</label>
<label><input type="checkbox" id="labels" checked> Postcode letters</label>
<span><button type="button" id="svg">Save as SVG</button> <button type="button" id="png">Save as PNG</button></span>
</div>
<div id="map" data-view="${t.view}" data-areas="${uk.f.map((r) => r.i).join(" ")}"><img src="${name}-labelled.png" width="${m.w * 5}" height="${m.h * 5}" alt="${t.alt}"></div>
<section id="color" hidden>
<h2>${t.h2}</h2>
<label for="data">Paste two columns from a spreadsheet: the postcode and one number. With postcodes only, the map counts them.</label>
<textarea id="data" rows="6" spellcheck="false" placeholder="SW1A 1AA&#9;2100&#10;M1 1AE&#9;4700"></textarea>
<p><button type="button" id="sample">Use example data</button></p>
<p class="text" id="result" role="status"></p>
<ul id="bad"></ul>
<p class="text small">Full postcodes (SW1A 1AA, sw1a1aa) and the first half (SW1A) both work. Lines that are not UK postcodes are listed, never guessed. The list stays in your browser and is not sent anywhere.</p>
</section>
<h2>Download the ${L ? "London" : "UK"} postcode map</h2>
<ul class="files">
${FILES.map(([f, n], i) => `<li><a${i < 2 ? ' class="main"' : ""} href="${f}" download>${n} (${kb(f)})</a></li>`).join("\n")}
</ul>
<p class="text">${t.files}</p>
<p class="text">Free for any use, also commercial. The data licence asks for one thing: keep the line with the sources (“Contains OS data ©…”) with the map or in your credits.</p>
<h2 id="count">${t.count}</h2>
<p class="text">${t.listText}</p>
<div class="tall" tabindex="0" role="region" aria-label="List of postcodes"><table id="listing"${L ? ' class="boroughs"' : ""}>
<thead><tr><th scope="col" id="first">${L ? "District" : "Area"}</th><th scope="col" id="second">${L ? "Places" : "Main town"}</th><th scope="col">Borough or council</th><th scope="col">Postcodes in use</th><th scope="col">Your total</th></tr></thead>
<tbody id="list">
${m.f.map((r) => `<tr><td>${r.i}</td><td>${esc(r.n.slice(r.i.length + 1))}</td><td>${L ? esc(m.b[r.i].join(", ")) : ""}</td><td>${L ? num(r.k) : r.c5 ? num(r.c5) : ""}</td><td></td></tr>`).join("\n")}
</tbody>
</table></div>
${t.more}
<p class="text">${L ? 'Sharing London between sales reps, franchises or drivers? <a href="/postcode-territory-map/?area=LONDON#try">See London split into territories</a>, then change it to your own list.' : 'Need your sales reps, franchises or delivery zones on one map? <a href="/postcode-territory-map/#try">Paste your list or click the districts, and see them as one map</a>.'} The finished map as PDF, SVG and PNG costs £19, and you download it at once.</p>
<h2>About the data</h2>
<p class="text">There is no free official file of postcode borders. We drew these from the ${num(live)} postcodes in Code-Point Open, the open list of Ordnance Survey: every place belongs to the district of the nearest postcode. The lines are therefore close to the real ones, but not official. As a check we left out one postcode in fifty: ${t.check}</p>
<p class="text">Postcodes that belong to a single company or sorting office, such as ${L ? "E98 or SW95" : "BS99 or LS98"}, are not drawn. Northern Ireland is one area, BT, because its postcodes are not in the open list. Jersey, Guernsey and the Isle of Man are not on the map.</p>
${CREDITS}
<h2>The same map with your sales data</h2>
<p class="text">In Odoo, our <a href="/sales-region-map-demo/#gbzip">Sales Region Map</a> colours the postcode areas from your orders and invoices. Try it in the browser with sample data.</p>
<p class="text">${L ? '<a href="/uk-postcode-map/">Postcode map of the whole UK</a>' : '<a href="/london-postcode-map/">London postcode map with districts</a>'} · <a href="/maps/">Free maps of 55 countries</a> · <a href="/3-digit-zip-code-map/">US ZIP code map</a></p>
<p class="small">Made with the help of AI by Geoteam, MB, company code 307156072, Lithuania. If you find a mistake, <a href="mailto:support@geoteam.app">tell us</a>. <a href="/">Our products</a></p>
<script src="/3-digit-zip-code-map/map.js"></script>
<script src="/uk-postcode-map/uk.js"></script>
<script src="/uk-postcode-map/app.js"></script>
</body>
</html>
`;
}
const chk = JSON.parse(fs.readFileSync(path.join(root, "tools/uk-check.json"), "utf8"));
Object.assign(T[0], { view: "UK", url: "/uk-postcode-map/", title: "UK postcode map: areas and districts, free PDF, SVG and heat map", desc: `Free UK postcode map with all ${uk.f.length} postcode areas and ${num(nDistricts)} districts. Colour it from your own list of postcodes, or download PDF, SVG, PNG and CSV. No account.`,
    set: "UK postcode areas and districts", setText: `Simplified borders of the ${uk.f.length} postcode areas of the United Kingdom and a list of ${num(nDistricts)} postcode districts with their main places, made from OS Code-Point Open and OS Open Names.`,
    h1: "UK postcode map", intro: `A postcode starts with one or two letters that name an area: M is Manchester, EH is Edinburgh. This map shows all ${uk.f.length} areas, with London enlarged. Click an area to see its districts, colour the map from your own list, or download it.`, alt: `Map of the United Kingdom divided into ${uk.f.length} postcode areas, with Greater London enlarged`, h2: "Make a postcode heat map from your list",
    data: [["uk-postcode-districts.csv", "List of districts, CSV", "text/csv"], ["uk-postcode-areas.geojson", "Areas as GeoJSON", "application/geo+json"]], files: "In the SVG files every area is a separate shape with an id such as <code>postcode-SW</code>, so you can recolour it in Illustrator, Inkscape or PowerPoint. The GeoJSON has real coordinates for QGIS, Leaflet and other mapping tools. The borders of all 2,683 districts as GeoJSON are <a href=\"https://github.com/geoteamjulius/uk-postcode-geojson\">on GitHub</a>. To save the districts of one area, choose it above the map and press Save.",
    count: `${uk.f.length} postcode areas: United Kingdom, all areas`, listText: "The main town gives the area its letters in most cases. The next column counts the postcodes in use today.", more: `<h2>Postcode maps by area</h2>
<p class="text">Each area has its own page with its districts, their places and a PDF to print.</p>
<ul class="maps">
${byArea.map((r) => `<li><a href="/uk-postcode-map/${r.i.toLowerCase()}/">${esc(r.n)}</a></li>`).join("\n")}
</ul>`, check: `${chk.area[0]}% of them fell inside their own area and ${chk.area[1]}% within 5 km of it.` });
Object.assign(T[1], { view: "LONDON", url: "/london-postcode-map/", title: "London postcode map: all districts, free PDF, SVG and heat map", desc: `Free London postcode map with ${lon.f.length} districts, from E1 to WC2 and out to Croydon, Harrow and Romford. Places and boroughs for every district. Download PDF, SVG or PNG, or colour it from your list.`,
    set: "London postcode districts", setText: `Simplified borders of ${lon.f.length} postcode districts in and around Greater London with their main places and boroughs, made from OS Code-Point Open and OS Open Names.`,
    h1: "London postcode map", intro: `All ${lon.f.length} postcode districts in and around Greater London: the inner ones that start with E, EC, N, NW, SE, SW, W and WC, and the outer areas such as Croydon (CR), Harrow (HA) and Romford (RM). Colour the map from your own list of postcodes, or download it.`, alt: `Map of ${lon.f.length} London postcode districts`, h2: "Make a London postcode heat map from your list",
    data: [["inner-london-postcode-map-labelled.svg", "Inner London, labelled SVG", "image/svg+xml"], ["london-postcode-districts.csv", "List of districts, CSV", "text/csv"], ["london-postcode-districts.geojson", "Districts as GeoJSON", "application/geo+json"]], files: `In the SVG files every district is a separate shape with an id such as <code>postcode-SW11</code>. Central districts are small: for them, take the inner London files or choose inner London above the map. The GeoJSON has real coordinates for QGIS, Leaflet and other mapping tools.`,
    count: `${lon.f.length} postcode districts: Greater London, districts`, listText: "Places are the largest named places in each district, and the borough is where its postcodes are; a second one is named when it holds at least 5% of them. In central London the letter after the number (SW1A, EC2M) is left out: SW1A and SW1P are both SW1.",
    more: `<h2>What the letters mean</h2>
<p class="text">E is East, EC East Central, N North, NW North West, SE South East, SW South West, W West and WC West Central. In each group the number 1 is the district nearest the centre. The others were numbered by the alphabet of their old sorting offices and not by distance: SE2 is Abbey Wood, at the edge of the city, while SE11 is Kennington, close to the centre. Outer areas use the letters of a town: BR Bromley, CR Croydon, DA Dartford, EN Enfield, HA Harrow, IG Ilford, KT Kingston, RM Romford, SM Sutton, TW Twickenham and UB Southall (Uxbridge). Some of their districts lie outside Greater London.</p>
<p class="text">Maps of one area: ${byArea.filter((r) => LONDON.includes(r.i)).map((r) => `<a href="/uk-postcode-map/${r.i.toLowerCase()}/">${esc(r.n)}</a>`).join(", ")}.</p>`, check: `${chk.london[0]}% of those in London fell inside their own district and ${chk.london[1]}% within 500 metres of it.` });
for (const t of T) fs.writeFileSync(path.join(t.dir, "index.html"), page(t));
const sm = path.join(root, "sitemap.xml"); let text = fs.readFileSync(sm, "utf8"); for (const t of T) { const line = `<url><loc>${SITE}${t.url}</loc></url>`; if (!text.includes(line)) text = text.replace("</urlset>", `${line}\n</urlset>`); } fs.writeFileSync(sm, text);
console.log(uk.f.length, "areas,", nDistricts, "districts; no label:", noneUK.join(" ") || "none", "| London:", noneL.join(" ") || "none", "| single areas:", Object.entries(one).flatMap(([, [, n]]) => n).join(" ") || "none", "| London smallest label", Math.min(...lon.f.filter((r) => r.c).map((r) => r.c[2])));
