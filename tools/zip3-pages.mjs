// node tools/zip3-pages.mjs  – writes /3-digit-zip-code-map/: label places, SVG and PNG files and index.html. Run after tools/zip3-data.py.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module";
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "3-digit-zip-code-map"), Z = createRequire(import.meta.url)(path.join(dir, "map.js"));
const raw = JSON.parse(fs.readFileSync(path.join(dir, "zip3.json"), "utf8")), m = Z.decode(structuredClone(raw)), n = m.f.length;

// The largest label (three digits, 1.7 by 0.75 em) that fits fully inside each area.
const spans = (rings, y) => { const x = [], o = []; for (const p of rings) for (let i = 0; i < p.length - 1; i++) if ((p[i][1] > y) !== (p[i + 1][1] > y)) x.push(p[i][0] + ((y - p[i][1]) * (p[i + 1][0] - p[i][0])) / (p[i + 1][1] - p[i][1])); x.sort((a, b) => a - b); for (let i = 0; i + 1 < x.length; i += 2) o.push([x[i], x[i + 1]]); return o; };
const cross = (a, b) => a.flatMap((p) => b.map((q) => [Math.max(p[0], q[0]), Math.min(p[1], q[1])]).filter((s) => s[1] > s[0]));
function fit(polys, f) {
    let best = null;
    for (const rings of polys) {
        const ys = rings[0].map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), h = 0.75 * f, w = 1.7 * f; if (y1 - y0 < h) continue;
        for (let i = 0; i <= 30; i++) {
            const y = y0 + h / 2 + ((y1 - y0 - h) * i) / 30, s = [-0.5, -0.25, 0, 0.25, 0.5].map((j) => spans(rings, y + j * h)).reduce(cross);
            for (const [a, b] of s) if (b - a >= w && (!best || b - a > best[2])) best = [(a + b) / 2, y, b - a];
        }
    }
    return best;
}
const SIZES = [16, 13, 11, 9, 7.5, 6, 5, 4, 3.3, 2.7, 2.2, 1.8, 1.5, 1.2, 1, 0.8, 0.65, 0.5, 0.4, 0.3, 0.2]; let none = [];
m.f.forEach((r, i) => { for (const f of SIZES) { const p = fit(r.polys, f); if (p) { raw.f[i].c = r.c = [+p[0].toFixed(2), +p[1].toFixed(2), f]; return; } } none.push(r.i); });
fs.writeFileSync(path.join(dir, "zip3.json"), JSON.stringify(raw));
const NAME = "us-3-digit-zip-code-map", file = (s) => path.join(dir, NAME + s), blank = Z.svg(m, { ids: true, px: 960 }), labeled = Z.svg(m, { ids: true, labels: true, px: 960 });
fs.writeFileSync(file(".svg"), blank); fs.writeFileSync(file("-labeled.svg"), labeled);

const esc = Z.esc, kb = (f) => { const k = fs.statSync(path.join(dir, f)).size / 1024; return k > 1000 ? `${(k / 1024).toFixed(1)} MB` : `${Math.round(k)} KB`; };
const old = fs.readFileSync(path.join(root, "tools/map-pages.mjs"), "utf8"), CSS = /const CSS = `([^`]+)`/.exec(old)[1], TOP = /const TOP = `([^`]+)`/.exec(old)[1], TOPCSS = /TOPCSS = "([^"]+)"/.exec(old)[1];
const png = async () => {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), "zp-")), port = 9300 + Math.floor(Math.random() * 600), sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}; let ws, id = 0;
    const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
    try {
        let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
        ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (e) => { const d = JSON.parse(e.data); wait[d.id]?.(d.result || d); };
        const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), frame = (await send("Page.getFrameTree")).frameTree.frame.id;
        for (const [s, svg, k] of [[".png", blank, 2], ["-labeled.png", labeled, 5]]) {
            await send("Emulation.setDeviceMetricsOverride", { width: m.w, height: m.h, deviceScaleFactor: k, mobile: false });
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><style>body{margin:0;background:#fff}svg{display:block;width:${m.w}px;height:${m.h}px}</style>${svg}` });
            await send("Runtime.evaluate", { expression: "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))", awaitPromise: true });
            fs.writeFileSync(file(s), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
        }
    } finally { ws?.close(); ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
    await new Promise((ok) => spawn("py", ["-c", "import sys\nfrom PIL import Image\nfor p in sys.argv[1:]:\n    Image.open(p).convert('RGB').quantize(32, dither=Image.Dither.NONE).save(p, optimize=True)", file(".png"), file("-labeled.png")], { stdio: "inherit" }).on("close", ok));
};
await png();

const SITE = "https://geoteam.app", URL_ = "/3-digit-zip-code-map/", at = (f) => `${SITE}${URL_}${f}`, license = "https://creativecommons.org/publicdomain/zero/1.0/", creator = { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` };
const five = m.f.reduce((a, r) => a + r.k, 0).toLocaleString("en-US"), FILES = [[`${NAME}.svg`, "Blank SVG", "image/svg+xml"], [`${NAME}-labeled.svg`, "Labeled SVG", "image/svg+xml"], [`${NAME}.png`, "Blank PNG", "image/png"], [`${NAME}-labeled.png`, "Labeled PNG", "image/png"], ["us-3-digit-zip-codes.csv", "List as CSV", "text/csv"], ["us-3-digit-zip-codes.geojson", "GeoJSON", "application/geo+json"]];
const title = "3-digit ZIP code map of the US and free ZIP heat map maker", desc = `Map of the ${n} areas that share the first three digits of a ZIP code. Make a heat map by ZIP code from your own list, zoom to a state, or download SVG, PNG, CSV and GeoJSON. Free, no account.`;
const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Dataset", name: "US 3-digit ZIP code areas (ZIP3)", description: `Simplified boundaries of ${n} areas formed by the first three digits of US ZIP codes, with the main place and states of each. Built from the Census Bureau's 2020 ZIP Code Tabulation Areas. Puerto Rico and the island territories are not included.`, url: SITE + URL_, license, isAccessibleForFree: true, creator, spatialCoverage: "United States", isBasedOn: "https://www.census.gov/geographies/mapping-files.html", distribution: FILES.map(([f, name, encodingFormat]) => ({ "@type": "DataDownload", name, encodingFormat, contentUrl: at(f) })) },
    { "@type": "ImageObject", contentUrl: at(`${NAME}-labeled.png`), license, acquireLicensePage: SITE + URL_, creditText: "MB Geoteam", creator, copyrightNotice: "Public domain (CC0)" }] };
const states = m.st.slice().sort((a, b) => a.n.localeCompare(b.n, "en"));
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${URL_}">
<meta property="og:title" content="${title}">
<meta property="og:image" content="${at(`${NAME}.png`)}">
<link rel="icon" href="/img/logo-96.png">
<style>${CSS}${TOPCSS}
#map{position:relative;margin:12px 0 20px;aspect-ratio:${m.w}/${m.h}}#map svg,#map img{display:block;width:100%;height:auto}#map path[data-z]:hover{stroke:#1d2126}
#tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #c4c7c5;border-radius:6px;padding:4px 8px;font-size:14px;white-space:nowrap}#tip[hidden]{display:none}
#tools{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;font-size:16px}#tools[hidden]{display:none}#tools label{display:flex;gap:8px;align-items:center}
select,button,textarea{font:inherit;color:inherit;border:1px solid #8b949e;border-radius:6px;background:#fff;padding:6px 10px}button{cursor:pointer;border-color:#1557a8;color:#1557a8}textarea{display:block;width:100%;max-width:720px;font-size:15px;margin:6px 0 10px}input[type=checkbox]{width:18px;height:18px;margin:0}
:focus-visible{outline:2px solid #1557a8;outline-offset:2px}#bad{font-size:15px;max-height:180px;overflow-y:auto}#bad:empty{display:none}.tall{max-height:520px;overflow:auto;border:1px solid #d5d9de;border-radius:6px;padding:0 14px}.tall thead th{position:sticky;top:0;background:#fff}#listing:not(.sums) :is(th,td):nth-child(5){display:none}
</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body>
${TOP}
<h1>3-digit ZIP code map of the United States</h1>
<p class="text">The first three digits of a ZIP code name a larger area: 770 is Houston, 021 is Boston. This map shows ${n} of these areas. Zoom to one state, color the map from your own list, or download it. Everything is free for any use, also commercial (<a href="${license}">CC0</a>).</p>
<p class="text">Dividing these areas between sales reps or dealers? <a href="/zip-code-territory-map/">Make a ZIP code territory map</a> by clicking or from a list. The finished PDF, SVG and PNG cost $19.</p>
<p class="text">Need all five digits? See the free <a href="/zip-code-map/">ZIP code maps of US cities and states</a>.</p>
<div id="tools" hidden>
<label for="state">Show <select id="state"><option value="">All states</option>${states.map((r) => `<option value="${r.i}">${esc(r.n)}</option>`).join("")}</select></label>
<label><input type="checkbox" id="labels" checked> ZIP numbers</label>
</div>
<div id="map"><img src="${NAME}.png" width="${m.w * 2}" height="${m.h * 2}" alt="Map of the United States divided into 3-digit ZIP code areas"></div>
<section id="color" hidden>
<h2>Make a heat map by ZIP code from your list</h2>
<label for="data">Paste two columns from a spreadsheet: the ZIP code and one number. With ZIP codes only, the map counts them.</label>
<textarea id="data" rows="6" spellcheck="false" placeholder="02139&#9;2100&#10;77002&#9;4700"></textarea>
<p><button type="button" id="sample">Use example data</button> <span id="save" hidden><button type="button" id="svg">Save as SVG</button> <button type="button" id="png">Save as PNG</button></span></p>
<p class="text" id="result" role="status"></p>
<ul id="bad"></ul>
<p class="text small">Full codes such as 02139, 02139-4307 and 2139 (a spreadsheet often drops the zero) are added up by their first three digits. The list stays in your browser and is not sent anywhere.</p>
</section>
<h2>Download</h2>
<ul class="files">
${FILES.map(([f, name], i) => `<li><a${i < 2 ? ' class="main"' : ""} href="${f}" download>${name} (${kb(f)})</a></li>`).join("\n")}
</ul>
<p class="text">In the SVG files every area is a separate shape, with an id such as <code>zip-021</code>. The labeled PNG is ${(m.w * 5).toLocaleString("en-US")} pixels wide. The smallest numbers, around New York, Boston and Washington, can only be read in the labeled SVG or when you choose a state above. ${none.length} city areas are too small for a number (${none.join(", ")}), but are in the list below. The GeoJSON has real coordinates for QGIS, Leaflet and other mapping tools. All files are also <a href="https://github.com/geoteamjulius/us-zip3-geojson">on GitHub</a>.</p>
<h2>All ${n} areas</h2>
<p class="text">The main place is the one with the most people living in the area. Choose a state above the map to shorten the list.</p>
<div class="tall" tabindex="0" role="region" aria-label="List of areas"><table id="listing">
<thead><tr><th scope="col">ZIP starts with</th><th scope="col">Main place</th><th scope="col">States</th><th scope="col">5-digit ZIP codes</th><th scope="col">Your total</th></tr></thead>
<tbody id="list">
${m.f.map((r) => `<tr data-z="${r.i}" data-s="${r.ss.join(" ")}"><td>${r.i}</td><td>${esc(r.n.slice(4))}</td><td>${r.ss.join(", ")}</td><td>${r.k}</td><td></td></tr>`).join("\n")}
</tbody>
</table></div>
<h2>About the data</h2>
<p class="text">The areas are joined from the ${five} ZIP Code Tabulation Areas of the 2020 census, which the US Census Bureau draws from the addresses in each ZIP code. They come close to postal ZIP codes but are not official postal boundaries. The column with 5-digit ZIP codes counts only codes that have such an area, so it leaves out most codes used for PO boxes and single companies.</p>
<p class="text">Some three-digit numbers have no area at all, for example 942, which belongs to government offices in Sacramento. Land without ZIP codes, such as deserts and large parks, is joined to a neighboring area. Borders are simplified, and Alaska and Hawaii are moved and not drawn to the same scale. Puerto Rico and the island territories are not on the map.</p>
<h2>The same map with your sales data</h2>
<p class="text">In Odoo, our <a href="/sales-region-map-demo/#uszip">Sales Region Map</a> colors these areas from your orders and invoices. Odoo can also list <a href="/odoo-sales-by-zip-code/">sales by ZIP code</a> without any add-on.</p>
<p class="text">Need states or other countries? See the <a href="/maps/">free maps of 55 countries</a>.</p>
<p class="small">Made with the help of AI by Geoteam, MB, company code 307156072, Lithuania. If you find a mistake, <a href="mailto:support@geoteam.app">tell us</a>. <a href="/">Our products</a></p>
<script src="map.js"></script>
<script src="app.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, "index.html"), html);
const sm = path.join(root, "sitemap.xml"), text = fs.readFileSync(sm, "utf8"), line = `<url><loc>${SITE}${URL_}</loc></url>`; if (!text.includes(line)) fs.writeFileSync(sm, text.replace("</urlset>", `${line}\n</urlset>`));
const sz = m.f.filter((r) => r.c).map((r) => r.c[2]); console.log(n, "areas, without label:", none.join(" ") || "none", "| smallest", Math.min(...sz), "| under 1:", sz.filter((s) => s < 1).length, "| page", Math.round(html.length / 1024), "KB |", FILES.map(([f]) => `${f} ${kb(f)}`).join(", "));
