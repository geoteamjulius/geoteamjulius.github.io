// node tools/uk-area-pages.mjs [--pictures=WORK_DIR] [--only=TN,GU --out=DIR]  – writes /uk-postcode-map/<area>/ for each of the 120 areas with districts: page, SVG, PNG and PDF. Run after tools/uk-councils.py and tools/uk-pages.mjs (style, header and list of areas are read from its page). PNG and PDF are drawn only with --pictures (WORK_DIR from tools/uk-towns.py); --only draws them for a look and stops.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module"; import { painter } from "./uk-pictures.mjs";
const root = path.resolve(import.meta.dirname, ".."), UK = path.join(root, "uk-postcode-map"), req = createRequire(import.meta.url), read = (f) => fs.readFileSync(f, "utf8");
const Z = req("../3-digit-zip-code-map/map.js"), { CREDIT } = req("../uk-postcode-map/uk.js"), esc = Z.esc, SITE = "https://geoteam.app", num = (n) => n.toLocaleString("en-GB"), arg = (k) => process.argv.find((x) => x.startsWith(`--${k}=`))?.split("=").slice(1).join("=");
const main = read(path.join(UK, "index.html")), STYLE = /<style>([\s\S]+?)<\/style>/.exec(main)[1].replace(/aspect-ratio:[\d/]+/, "aspect-ratio:RATIO"), TOP = /<header[\s\S]+?<\/header>/.exec(main)[0], SELECT = /<select id="view">[\s\S]+?<\/select>/.exec(main)[0].replace(" selected", ""), AREAS = /data-areas="([^"]+)"/.exec(main)[1], check = JSON.parse(read(path.join(root, "tools/uk-check.json")));
const OGL = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", creator = { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` };
const uk = JSON.parse(read(path.join(UK, "uk.json"))), LONDON = new Set("E EC N NW SE SW W WC HA UB TW KT SM CR BR DA RM IG EN".split(" "));

// Areas that share a border: they have at least two border points in common.
const pts = {}; for (const f of JSON.parse(read(path.join(UK, "uk-postcode-areas.geojson"))).features) { const s = (pts[f.properties.area] = new Set()), walk = (c) => (typeof c[0] === "number" ? s.add(c.join()) : c.forEach(walk)); walk(f.geometry.coordinates); }
const near = (a) => Object.keys(pts).filter((b) => { if (b === a) return false; let n = 0; for (const p of pts[a]) if (pts[b].has(p) && ++n > 1) return true; return false; });

const one = uk.f.filter((r) => fs.existsSync(path.join(UK, "d", `${r.i}.json`))).map((r) => {
    const m = Z.decode(JSON.parse(read(path.join(UK, "d", `${r.i}.json`)))), a = r.i, town = r.n.slice(a.length + 1), dir = path.join(UK, a.toLowerCase()), file = `${a.toLowerCase()}-postcode-map`;
    return { a, town, m, dir, file, svg: Z.svg(m, { ids: true, prefix: "postcode", labels: true, px: 960, credit: CREDIT, title: `${a} postcode map: districts of ${town}` }) };
}), byArea = Object.fromEntries(one.map((t) => [t.a, t]));
if (!arg("only")) for (const t of one) { fs.mkdirSync(t.dir, { recursive: true }); fs.writeFileSync(path.join(t.dir, t.file + ".svg"), t.svg); }

async function pictures(list) {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), "uka-")), port = 9300 + Math.floor(Math.random() * 600), sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}; let ws, id = 0;
    const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" }), pngs = [];
    try {
        let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
        ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (e) => { const d = JSON.parse(e.data); wait[d.id]?.(d.result || d); };
        const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), frame = (await send("Page.getFrameTree")).frameTree.frame.id;
        for (const { dir, file, a, town } of list) {
            const { svg, w: bw, h: bh, clash, missed, overlap } = draw(a, town), H = bh; if (clash) console.log(a, "two neighbours share a colour"); if (missed.length || overlap.length) console.log(a, "no room for:", missed.join(", "), "| codes that touch:", overlap.join(" "));
            await send("Emulation.setDeviceMetricsOverride", { width: bw, height: H, deviceScaleFactor: 2, mobile: false });
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><style>body{margin:0;background:#fff}svg{display:block;width:${bw}px;height:${H}px}</style>${svg}` });
            await send("Runtime.evaluate", { expression: "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))", awaitPromise: true });
            const to = arg("out") || dir, f = path.join(to, file + ".png"); fs.writeFileSync(f, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); pngs.push(f);
            const size = ([w, h]) => Math.min((w - 0.8) / bw, (h - 0.8) / bh) * 96, [w, h] = [[11.69, 8.27], [8.27, 11.69]].sort((p, q) => size(q) - size(p))[0], q = size([w, h]); // A4, the way round that gives the larger map
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><title>${file}</title><style>@page{size:${w}in ${h}in;margin:0}html,body{margin:0;height:${h - 0.02}in;overflow:hidden}body{display:grid;place-content:center;justify-items:center}svg{width:${bw * q}px;height:${bh * q}px}</style>${svg}` });
            fs.writeFileSync(path.join(to, file + ".pdf"), Buffer.from((await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true })).data, "base64"));
        }
    } finally { ws?.close(); ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
    await new Promise((ok) => spawn("py", ["-c", "import sys\nfrom PIL import Image\nfor p in sys.argv[1:]:\n    Image.open(p).convert('RGB').quantize(64, dither=Image.Dither.NONE).save(p, optimize=True)", ...pngs], { stdio: "inherit" }).on("close", ok));
}
const draw = arg("pictures") && painter(Object.fromEntries(one.map((t) => [t.a, t.m])), arg("pictures"), Z, CREDIT), only = arg("only")?.split(","), todo = only ? one.filter((t) => only.includes(t.a)) : one;
if (draw) await Promise.all([0, 1, 2].map((k) => pictures(todo.filter((_, i) => i % 3 === k)))); if (only) process.exit();

const COUNCILS = JSON.parse(read(path.join(root, "tools/uk-councils.json")));
function councils(a) { // shares of 1% and more; the rest is a few postcodes across a border
    const l = COUNCILS[a].filter((c) => c[1] >= 1), all = COUNCILS[a].length === 1; if (l.length === 1) return `${all ? "All" : "Almost all"} of it is in the council area of ${esc(l[0][0])}.`;
    const top = l.slice(0, 4).filter((c, i) => !i || c[1] >= 3), names = and(top.map(([n, p]) => `${esc(n)} (${Math.round(p)}%)`));
    return `It reaches into ${l.length} council areas${top.length === l.length ? `: ${names}` : `; the largest ${top.length > 1 ? "shares of its postcodes are" : "share of its postcodes is"} in ${names}`}.`;
}
const link = (a) => `<a href="/uk-postcode-map/${a.toLowerCase()}/">${a} ${esc(byArea[a].town)}</a>`, and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
function page({ a, town, m, dir, file }) {
    const url = `/uk-postcode-map/${a.toLowerCase()}/`, n = m.f.length, live = m.f.reduce((s, r) => s + r.k, 0), top = [...m.f].sort((x, y) => y.k - x.k)[0], first = m.f[0].i, last = m.f.at(-1).i, next = near(a).filter((b) => byArea[b]), places = (r) => r.n.slice(r.i.length + 1);
    const png = fs.readFileSync(path.join(dir, file + ".png")), pic = [png.readUInt32BE(16), png.readUInt32BE(20)], kb = (e) => Math.max(1, Math.round(fs.statSync(path.join(dir, file + e)).size / 1024)), one1 = n === 1, range = one1 ? first : `${first} to ${last}`;
    const title = `${a} postcode map: ${town} ${one1 ? "district" : "districts"} ${range}, free PDF`, desc = `Free ${a} postcode map (${town}) with ${one1 ? "its one district" : `all ${n} districts, ${range},`} and the places and council of ${one1 ? "it" : "each"}. Print the PDF, download SVG or PNG, or colour the map from your own list.`;
    const FILES = [[".pdf", "PDF, A4", "application/pdf"], [".svg", "SVG, editable", "image/svg+xml"], [".png", "PNG", "image/png"]];
    const ld = { "@context": "https://schema.org", "@graph": [
        { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "UK postcode map", item: `${SITE}/uk-postcode-map/` }, { "@type": "ListItem", position: 2, name: `${a} ${town}`, item: SITE + url }] },
        { "@type": "ImageObject", contentUrl: `${SITE}${url}${file}.png`, license: OGL, acquireLicensePage: SITE + url, creditText: CREDIT, creator, copyrightNotice: CREDIT }] };
    return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${SITE}${url}${file}.png">
<link rel="icon" href="/img/logo-96.png">
<style>${STYLE.replace("RATIO", `${m.w}/${m.h}`)}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body>
${TOP}
<h1>${a} postcode map: ${esc(town)}</h1>
<p class="text">${one1 ? `The ${a} postcode area (${esc(town)}) has one district, ${first}` : `The ${a} postcode area (${esc(town)}) has ${n} districts, from ${first} to ${last}`}, with ${num(live)} postcodes in use.${one1 ? "" : ` The one with the most postcodes is ${top.i}.`} ${councils(a)}</p>
<div id="tools" hidden>
<label for="view">Show ${SELECT.replace(`value="${a}"`, `value="${a}" selected`)}</label>
<label><input type="checkbox" id="labels" checked> Postcode letters</label>
<span><button type="button" id="svg">Save as SVG</button> <button type="button" id="png">Save as PNG</button></span>
</div>
<div id="map" data-view="${a}" data-areas="${AREAS}"><img src="${file}.png" width="${pic[0]}" height="${pic[1]}" style="height:100%;object-fit:contain" alt="Coloured map of the ${a} postcode area, ${esc(town)}, with ${one1 ? `district ${first}` : `${n} districts from ${first} to ${last}`}"></div>
<h2>Download the ${a} postcode map</h2>
<ul class="files">
${FILES.map(([e, t], i) => `<li><a${i ? "" : ' class="main"'} href="${file}${e}" download>${t} (${kb(e)} KB)</a></li>`).join("\n")}
</ul>
<p><a href="${file}.pdf"><img src="${file}.png" width="${pic[0]}" height="${pic[1]}" loading="lazy" style="display:block;width:100%;max-width:720px;height:auto;border:1px solid #d5d9de" alt="${a} postcode map with towns and neighbouring areas"></a></p>
<p class="text">The PDF and the PNG show the towns and the neighbouring areas; the SVG has only the districts, ready to colour. Free for any use, also commercial. The data licence asks for one thing: keep the line with the sources (“Contains OS data ©…”) with the map or in your credits. In the SVG every district is a separate shape with an id such as <code>postcode-${top.i}</code>.</p>
<p class="text">Sharing ${a} between sales reps, franchises or drivers? <a href="/postcode-territory-map/?area=${a}#try">See ${a} split into territories</a>, then change it to your own list, also with other areas. The finished map as PDF, SVG and PNG costs £19, and you download it at once.</p>
<h2 id="count">${n} postcode district${one1 ? "" : "s"}: ${a} ${esc(town)}</h2>
<p class="text">Up to three places per district, from OS Open Names: towns first, then the places with the largest area and the most postcodes. It is not a full list. The council is where the postcodes of the district are (council areas of October 2026); a second one is named when it holds at least 5% of them.</p>
<div class="tall" tabindex="0" role="region" aria-label="List of postcodes"><table id="listing" class="boroughs">
<thead><tr><th scope="col" id="first">District</th><th scope="col" id="second">Places</th><th scope="col">Borough or council</th><th scope="col">Postcodes in use</th><th scope="col">Your total</th></tr></thead>
<tbody id="list">
${m.f.map((r) => `<tr><td>${r.i}</td><td>${esc(places(r))}</td><td>${esc(m.b[r.i].join(", "))}</td><td>${num(r.k)}</td><td></td></tr>`).join("\n")}
</tbody>
</table></div>
<section id="color" hidden>
<h2>Colour the ${a} map from your own list</h2>
<label for="data">Paste two columns from a spreadsheet: the postcode and one number. With postcodes only, the map counts them.</label>
<textarea id="data" rows="6" spellcheck="false" placeholder="${m.f[0].i}&#9;2100${one1 ? "" : `&#10;${m.f[1].i}&#9;4700`}"></textarea>
<p><button type="button" id="sample">Use example data</button></p>
<p class="text" id="result" role="status"></p>
<ul id="bad"></ul>
<p class="text small">Full postcodes and district codes both work. Lines that are not UK postcodes are listed, never guessed. The list stays in your browser and is not sent anywhere.</p>
</section>
<h2>${next.length ? `Areas next to ${a}` : "More postcode maps"}</h2>
<p class="text">${next.length ? `${esc(town)} (${a}) borders ${and(next.map(link))}. ` : ""}${LONDON.has(a) ? '<a href="/london-postcode-map/">All London districts on one map</a>. ' : ""}<a href="/uk-postcode-map/">All 121 areas on the UK postcode map</a>.</p>
<h2>About the data</h2>
<p class="text">There is no free official file of postcode borders. We drew these from Code-Point Open, the open list of Ordnance Survey: every place belongs to the district of the nearest postcode. The lines are therefore close to the real ones, but not official. As a check of the whole country we left out one postcode in fifty: ${check.district[0]}% of them fell inside their own district and ${check.district[1]}% within 1 km of it. Codes that belong to a single company or sorting office are not drawn.</p>
<p class="text small">${esc(CREDIT)}. Used under the <a href="${OGL}">Open Government Licence v3.0</a>. The coast comes from Natural Earth (public domain).</p>
<p class="text">Do you use Odoo? Our <a href="/sales-region-map-demo/#gbzip">Sales Region Map</a> colours the UK postcode areas from your orders and invoices.</p>
<p class="small">Made with the help of AI by Geoteam, MB, company code 307156072, Lithuania. If you find a mistake, <a href="mailto:support@geoteam.app">tell us</a>. <a href="/">Our products</a></p>
<script src="/3-digit-zip-code-map/map.js"></script>
<script src="/uk-postcode-map/uk.js"></script>
<script src="/uk-postcode-map/app.js"></script>
</body>
</html>
`;
}
for (const t of one) fs.writeFileSync(path.join(t.dir, "index.html"), page(t));
const sm = path.join(root, "sitemap.xml"); let text = read(sm); for (const t of one) { const line = `<url><loc>${SITE}/uk-postcode-map/${t.a.toLowerCase()}/</loc></url>`; if (!text.includes(line)) text = text.replace("</urlset>", `${line}\n</urlset>`); } fs.writeFileSync(sm, text);
console.log(one.length, "area pages");
