// node tools/map-pages.mjs [--png] && py tools/shrink-png.py  – writes /maps/: one page per map of /clickable-map/ with SVG, CSV and (with --png, headless Chrome) PNG files.
import { execFileSync, spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), SITE = "https://geoteam.app", MAIL = "support@geoteam.app", read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const EMBED = new Function(`${read("clickable-map/core.js")};${read("clickable-map/embed.js")};return EMBED`)();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Natural Earth still carries older codes; current ones from ISO 3166-2 as in pycountry 24.6.1.
const pairs = (cc, s) => s.split(" ").map((p) => p.split(":")).map(([a, b]) => [`${cc}-${a}`, `${cc}-${b}`]);
const CODES = Object.fromEntries([
    ...pairs("CZ", "PR:10 ST:20 JC:31 PL:32 KA:41 US:42 LI:51 KR:52 PA:53 VY:63 JM:64 OL:71 ZL:72 MO:80"), ...pairs("EE", "67:68 82:81 86:87 44:45 65:64 78:79 49:50 57:56 59:60 70:71 51:52"),
    ...pairs("GT", "JU:22 CQ:20 PE:17 SM:12 HU:13 QC:14 AV:16 IZ:18 ZA:19 RE:11 SU:10 ES:05 SR:06 CM:04 SA:03 GU:01 JA:21 PR:02 SO:07 QZ:09 BV:15 TO:08"), ...pairs("IN", "UT:UK OR:OD CT:CG TG:TS"),
    ...pairs("PL", "SL:24 MA:12 PK:18 DS:02 OP:16 PD:20 WN:28 LB:08 ZP:32 LU:06 PM:22 MZ:14 LD:10 KP:04 WP:30 SK:26"), ...pairs("ZA", "NL:KZN GT:GP"), ["FR-75", "FR-75C"], ["GR-A1", "GR-I"], ["IT-AO", "IT-23"], ["MX-DIF", "MX-CMX"],
]);
// English names where the map uses the local ones.
const EN = {
    de: { BY: "Bavaria", HE: "Hesse", MV: "Mecklenburg-Western Pomerania", NI: "Lower Saxony", NW: "North Rhine-Westphalia", RP: "Rhineland-Palatinate", SN: "Saxony", ST: "Saxony-Anhalt", TH: "Thuringia" },
    at: { 2: "Carinthia", 3: "Lower Austria", 4: "Upper Austria", 6: "Styria", 7: "Tyrol", 9: "Vienna" },
    cz: { 20: "Central Bohemia", 31: "South Bohemia", 32: "Plzeň", 41: "Karlovy Vary", 42: "Ústí nad Labem", 51: "Liberec", 52: "Hradec Králové", 53: "Pardubice", 63: "Vysočina", 64: "South Moravia", 71: "Olomouc", 72: "Zlín", 80: "Moravia-Silesia" },
    dk: { 81: "North Denmark", 82: "Central Denmark", 83: "Southern Denmark", 84: "Capital Region", 85: "Zealand" },
    fi: { "02": "South Karelia", "03": "South Ostrobothnia", "04": "South Savo", "06": "Kanta-Häme", "07": "Central Ostrobothnia", "08": "Central Finland", 10: "Lapland", 11: "Pirkanmaa", 12: "Ostrobothnia", 13: "North Karelia", 14: "North Ostrobothnia", 15: "North Savo", 16: "Päijät-Häme", 19: "Southwest Finland" },
    sk: { BC: "Banská Bystrica", BL: "Bratislava", KI: "Košice", NI: "Nitra", PV: "Prešov", TA: "Trnava", TC: "Trenčín", ZI: "Žilina" },
};
const WHAT = { us: "50 states and the District of Columbia", world: "236 countries and territories", ca: "10 provinces and 3 territories", au: "6 states and 2 territories", in: "28 states and 8 union territories", es: "50 provinces and the cities of Ceuta and Melilla", pt: "18 districts and the autonomous regions of Azores and Madeira", be: "10 provinces and Brussels", ro: "41 counties and Bucharest", br: "26 states and the Federal District", ar: "23 provinces and the city of Buenos Aires", gr: "13 regions and Mount Athos", my: "13 states and 3 federal territories", ng: "36 states and the Federal Capital Territory", th: "76 provinces and Bangkok", do: "31 provinces and the National District", fr: "96 departments of mainland France and Corsica",
    ua: "24 oblasts, the Autonomous Republic of Crimea and the cities of Kyiv and Sevastopol", kr: "9 provinces and 8 metropolitan or special cities", vn: "28 provinces and 6 cities", co: "31 departments and Bogotá", pe: "24 departments, Callao and Lima Province",
    uz: "12 regions, Karakalpakstan and the city of Tashkent", ge: "9 regions, Abkhazia, Adjara and Tbilisi", am: "10 provinces and Yerevan", cz: "13 regions and Prague", ph: "79 provinces and Metro Manila" };
const NOTE = {
    no: "The map shows the 11 counties of 2020–2023, the ones that have ISO 3166-2 codes. Norway has had 15 counties since January 2024, but the 2026 code lists we checked do not have them yet. Oslo is drawn larger than it is.", it: "Sardinia is drawn with its eight provinces of 2005–2016, four of which have no current ISO code.", ph: "Newer provinces are not drawn separately: Dinagat Islands, Davao Occidental and the two parts of Maguindanao, which was split in 2022.",
    fi: "Åland (FI-01) is not on the map.", ec: "The Galápagos Islands (EC-W) are not on the map.", co: "San Andrés, Providencia and Santa Catalina (CO-SAP) are not on the map.", vn: "The map shows the 34 provinces and cities after the merger of July 2025.",
    world: "Antarctica and a few territories, such as French Guiana, Gibraltar and Svalbard, have no entry of their own. XK for Kosovo is a user-assigned code, not an official ISO one.",
};
// Which maps the Odoo module offers in each Odoo version (its list MAPS, not its files: some countries have a file but no states in Odoo), and which ones its demo can show.
const offers = (branch) => new Set([...execFileSync("git", ["-C", path.join(root, "../odoo-sales-map"), "show", `${branch}:sales_region_map/static/src/region_geo.js`], { encoding: "utf8" }).match(/export const MAPS = \[.*?\]\];/s)[0].matchAll(/\["(\w+)", /g)].map((m) => m[1]));
const ODOO = [["18", offers("18.0")], ["19", offers("19.0")], ["20", offers("main")]];
ODOO[0][1].delete("vn"); // Odoo 18 has a different map there, with the 63 older provinces
const odoo = (key) => {
    const v = ODOO.filter(([, maps]) => maps.has(key)).map(([n]) => n); if (!v.length) return "";
    return `<p class="text">Do you use Odoo${v.length < 3 ? ` ${v.join(" or ")}` : ""}? Our paid module <a href="/sales-region-map-demo/${DEMO.has(key) ? `#${key}` : ""}">Sales Region Map</a> colors this map from your orders and invoices. ${DEMO.has(key) ? "The demo works without an account." : "The demo shows other countries and works without an account."}</p>\n`;
};
const DEMO = new Set([...read("sales-region-map-demo/index.html").match(/<select id="map".*?<\/select>/s)[0].matchAll(/value="(\w+)"/g)].map((m) => m[1]));
const plural = (n) => (n.endsWith("y") ? `${n.slice(0, -1)}ies` : `${n}s`), slugOf = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const strip = (s) => s.replace(/ data-(region-map|fill|linked|new-tab|codes)="[^"]*"/g, "").replace(/ class="region-map"/, "").replace(/ data-region="/g, ' id="');
// On a phone the codes of the page are drawn twice as large (.p1), a little smaller (.p2) or, without room, not at all (.p0); the files keep the 13 px codes.
function phone(svg) {
    const done = []; let hidden = 0;
    const wide = (t) => [...t].reduce((n, c) => n + (/\d/.test(c) ? 0.56 : /[WM]/.test(c) ? 0.92 : /[IJ]/.test(c) ? 0.4 : 0.72), 0.2);
    const out = svg.replace(/<text x="([\d.-]+)" y="([\d.-]+)"([^>]*)>([^<]+)</g, (all, x, y, rest, t) => {
        for (const [k, f] of [[1, 26], [2, 21]]) { const w = wide(t) * f, h = 0.95 * f, b = [x - w / 2, y - h / 2, +x + w / 2, +y + h / 2]; if (!done.some((d) => b[0] < d[2] && b[2] > d[0] && b[1] < d[3] && b[3] > d[1])) { done.push(b); return `<text class="p${k}" x="${x}" y="${y}"${rest}>${t}<`; } }
        hidden++; return `<text class="p0" x="${x}" y="${y}"${rest}>${t}<`;
    });
    return `<figure>${out}</figure>${hidden ? '\n<p class="small only">Some codes do not fit on a small screen. The list below has all of them.</p>' : ""}`;
}
const CSS = `*{box-sizing:border-box}body{font:17px/1.6 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#1d2126;max-width:960px;margin:0 auto;padding:24px 20px}h1{font-size:34px;line-height:1.2;letter-spacing:-.01em;margin:8px 0 10px}h2{font-size:23px;line-height:1.3;margin:36px 0 8px}p,ul{margin:0 0 14px}a{color:#1557a8}.text{max-width:720px}.small{font-size:14px;color:#59636e}figure{margin:20px 0}figure svg{display:block;width:100%;height:auto;max-height:80vh}figure path:hover{fill:#8fc1f3}.files{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 14px;padding:0;list-style:none}.files a{display:block;padding:8px 14px;border:1px solid #1557a8;border-radius:6px;text-decoration:none}.files a.main{background:#1557a8;color:#fff}.wide{overflow-x:auto}table{border-collapse:collapse;min-width:min(100%,420px)}th,td{text-align:left;padding:6px 18px 6px 0;border-bottom:1px solid #d5d9de;vertical-align:top}th{font-size:14px;color:#59636e}.maps{columns:3 220px;padding:0;list-style:none}.maps li{margin-bottom:6px;break-inside:avoid}.only{display:none}@media(max-width:600px){h1{font-size:28px}figure .p1{font-size:26px}figure .p2{font-size:21px}figure .p0{display:none}.only{display:block}}`;
// The same header as on the other pages of the site.
const TOP = `<header class="top"><a href="/"><img src="/img/logo-96.png" width="26" height="26" alt="">MB Geoteam</a><a href="/#sheets">Google Sheets</a><a href="/#odoo">Odoo</a><a href="/#free">Free tools</a><a href="/#contact">Contact</a></header>`, TOPCSS = ".top{display:flex;flex-wrap:wrap;gap:6px 22px;align-items:center;font-size:15px;line-height:1.4;padding-bottom:14px;margin-bottom:28px;border-bottom:1px solid #dfe5ec}.top a{color:#1d2126;text-decoration:none}.top a:hover{text-decoration:underline}.top a:first-child{display:flex;align-items:center;gap:8px;font-weight:700;margin-right:auto}.top img{display:block;width:26px;height:26px;margin:0;border:0}@media(max-width:560px){.top a:first-child{flex-basis:100%}}";
const page = (url, title, desc, body, image, data) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:image" content="${SITE}${image}">
<link rel="icon" href="/img/logo-96.png">
<style>${CSS}${TOPCSS}</style>${data ? `\n<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
${TOP}
${body}
<p class="small">Made by Geoteam, MB, company code 307156072, Lithuania. <a href="/">Our products</a> · <a href="mailto:${MAIL}">${MAIL}</a></p>
</body>
</html>
`;

// Rough center of each country (latitude, longitude), used only to choose which other maps a page links to.
const PLACE = Object.fromEntries("ar:-35,-65 am:40,45 au:-25,134 at:47,14 be:51,4 br:-10,-52 bg:43,25 ca:58,-105 cl:-33,-71 co:4,-73 cr:10,-84 cz:50,15 dk:56,10 do:19,-70 ec:-1,-78 eg:27,30 ee:59,26 fi:63,26 fr:47,2 ge:42,43 de:51,10 gr:39,22 gt:15,-90 in:22,79 ie:53,-8 it:43,12 jp:36,138 jo:31,36 lt:55,24 my:3,102 mx:23,-102 nl:52,5 nz:-41,174 ng:9,8 no:61,9 pe:-10,-76 ph:13,122 pl:52,19 pt:39,-8 ro:46,25 sa:24,45 sk:49,19 za:-29,25 kr:36,128 es:40,-4 se:61,15 ch:47,8 th:15,101 tr:39,35 ua:49,32 ae:24,54 uy:-33,-56 uz:41,64 vn:16,108 us:39,-98".split(" ").map((p) => p.split(":")).map(([k, v]) => [k, v.split(",").map((x) => (Number(x) * Math.PI) / 180)]));
const apart = ([a, b], [c, d]) => Math.acos(Math.min(1, Math.sin(a) * Math.sin(c) + Math.cos(a) * Math.cos(c) * Math.cos(b - d)));
const near = (key) => (key === "world" ? ["us", "ca", "de", "fr", "in", "au", "za"] : Object.keys(PLACE).filter((k) => k !== key).sort((a, b) => apart(PLACE[key], PLACE[a]) - apart(PLACE[key], PLACE[b])).slice(0, 6));
const index = JSON.parse(read("clickable-map/maps/index.json")), made = [], shots = [], out = path.join(root, "maps");
for (const { key } of index) {
    const map = JSON.parse(read(`clickable-map/maps/${key}.json`)), world = key === "world", us = key === "us";
    map.regions.forEach((r) => { r.id = CODES[r.id] || r.id; });
    const n = map.regions.length, country = map.title.split(" – ")[0], nouns = plural(map.noun), slug = { world: "world-countries", us: "us-states", ae: "uae-emirates" }[key] || `${slugOf(country)}-${nouns}`, url = `/maps/${slug}/`, dir = path.join(out, slug), file = (s) => `${slug}-map${s}`;
    const short = country.replace("United States", "the United States").replace("United Arab Emirates", "the United Arab Emirates").replace(/^(Netherlands|Philippines|Dominican Republic)$/, "the $1"), what = WHAT[key] || `${n} ${nouns}`, mixed = Boolean(WHAT[key]) && !world;
    const cfg = { key, fill: "#d9dee5", linked: "#338ced", border: "#ffffff", newTab: false, codes: false, rows: {} }, blank = strip(EMBED.svg(map, cfg)), labeled = strip(EMBED.svg(map, { ...cfg, codes: true }));
    const code = (r) => (us ? `US-${r.id}` : r.id), en = (r) => EN[key]?.[r.id.slice(3)] || "", rows = map.regions.slice().sort((a, b) => a.name.localeCompare(b.name, "en")), std = world ? "ISO 3166-1" : "ISO 3166-2", missing = n - EMBED.labels(map).length;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, file(".svg")), blank); fs.writeFileSync(path.join(dir, file("-labeled.svg")), labeled);
    const q = (s) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s), withEn = Boolean(EN[key]);
    fs.writeFileSync(path.join(dir, file(".csv")), `\ufeff${["code", "name", ...(withEn ? ["english_name"] : [])].join(",")}\r\n${rows.map((r) => [code(r), r.name, ...(withEn ? [en(r) || r.name] : [])].map(q).join(",")).join("\r\n")}\r\n`);
    shots.push([path.join(dir, file(".png")), blank, map], [path.join(dir, file("-labeled.png")), labeled, map]);
    const title = world ? "World map with country codes: free SVG, PNG and CSV" : us ? "US states map: blank and labeled, free SVG and PNG" : `Map of ${short}: ${mixed ? "" : `${n} `}${nouns} with codes, SVG and PNG`;
    // For Google Dataset Search and the license label in Google Images.
    const at = (s) => `${SITE}${url}${file(s)}`, license = "https://creativecommons.org/publicdomain/zero/1.0/", creator = { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` }, subject = world ? "World map" : `Map of ${short}`;
    const facts = { "@context": "https://schema.org", "@graph": [
        { "@type": "Dataset", name: `${subject}: ${world ? "countries" : nouns} with ${std} codes`, description: `${subject} with ${what}. Names and ${std} codes as CSV, simplified borders as SVG with one shape per ${world ? "country" : map.noun}, and PNG images.${NOTE[key] ? ` ${NOTE[key]}` : ""}`, url: `${SITE}${url}`, license, isAccessibleForFree: true, creator, spatialCoverage: world ? "World" : country, isBasedOn: us ? "https://www.census.gov/geographies/mapping-files.html" : "https://www.naturalearthdata.com/",
            distribution: [["CSV", "text/csv", ".csv"], ["SVG", "image/svg+xml", ".svg"], ["SVG with labels", "image/svg+xml", "-labeled.svg"], ["PNG", "image/png", ".png"], ["PNG with labels", "image/png", "-labeled.png"]].map(([name, encodingFormat, s]) => ({ "@type": "DataDownload", name, encodingFormat, contentUrl: at(s) })) },
        ...[".png", "-labeled.png"].map((s) => ({ "@type": "ImageObject", contentUrl: at(s), license, acquireLicensePage: `${SITE}${url}`, creditText: "MB Geoteam", creator, copyrightNotice: "Public domain (CC0)" })),
    ] };
    made.push({ url, country, nouns: mixed ? nouns : `${n} ${nouns}`, key, world });
    fs.writeFileSync(path.join(dir, "index.html"), page(url, title, `${world ? "World map" : `Map of ${short}`} with ${what}, names and ${std} codes. Blank and labeled versions as SVG and PNG, and the list as CSV. Free for any use, no account.`, `<p class="small"><a href="/maps/">All maps</a></p>
<h1>${esc(world ? "World map with country codes" : us ? "Map of US states" : `Map of ${short} with ${nouns}`)}</h1>
<p class="text">This map shows ${esc(what)}. Download it blank or labeled, or take the list of names and codes. All files are free for any use, also commercial (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>), and you don't have to credit us.</p>
${phone(labeled)}
<ul class="files">
<li><a class="main" href="${file(".svg")}" download>Blank SVG</a></li>
<li><a class="main" href="${file("-labeled.svg")}" download>Labeled SVG</a></li>
<li><a href="${file(".png")}" download>Blank PNG</a></li>
<li><a href="${file("-labeled.png")}" download>Labeled PNG</a></li>
<li><a href="${file(".csv")}" download>List as CSV</a></li>
</ul>
<p class="text">In the SVG files every ${esc(world ? "country" : map.noun)} is a separate shape${us ? " with its postal code as the id" : ` with its code as the id (for example <code>${esc(map.regions[0].id)}</code>)`}, so you can recolor it in Illustrator, Inkscape, Figma or with CSS.${missing ? ` ${missing} ${missing === 1 ? "area is" : "areas are"} too small for a label on the map, but ${missing === 1 ? "is" : "are"} in the list below.` : ""}</p>
${us ? '<p class="text">Sales territories finer than states? <a href="/zip-code-territory-map/">Divide the US by 3-digit ZIP code</a> and download one map to print, $19. For one city or state there are free <a href="/zip-code-map/">ZIP code maps</a>.</p>\n' : ""}<p class="text">Want each ${esc(world ? "country" : map.noun)} to open a page on your website? <a href="/clickable-map/?map=${key}">Make this map clickable</a>. It is free too.</p>
${odoo(key)}<h2>${esc(world ? "Countries and codes" : `${nouns[0].toUpperCase()}${nouns.slice(1)} and codes`)}</h2>
<div class="wide"><table>
<thead><tr><th scope="col">${std} code</th><th scope="col">Name</th>${withEn ? '<th scope="col">English name</th>' : ""}</tr></thead>
<tbody>
${rows.map((r) => `<tr><td>${esc(code(r))}</td><td>${esc(r.name)}</td>${withEn ? `<td>${esc(en(r) || r.name)}</td>` : ""}</tr>`).join("\n")}
</tbody>
</table></div>
<h2>More maps</h2>
<p class="text"><!--MORE ${key}--></p>
<h2>About the data</h2>
<p class="text">${NOTE[key] ? `${esc(NOTE[key])} ` : ""}Borders come from ${us ? "the US Census Bureau" : "Natural Earth"} and are simplified, so use the map for illustration and not for measuring.${us ? " Alaska and Hawaii are moved and not drawn to the same scale." : " They are not a statement about disputed areas."} Codes follow ${std}. If you find a mistake, <a href="mailto:${MAIL}">tell us</a>.</p>`, `${url}${file("-labeled.png")}`, facts));
}
// Links to other maps need every address, so they are filled in after the loop.
for (const m of made) {
    const f = path.join(root, m.url, "index.html"), links = near(m.key).map((k) => made.find((x) => x.key === k)).map((x) => `<a href="${x.url}">${esc(x.country)}</a>`);
    if (m.key === "us") links.unshift('<a href="/3-digit-zip-code-map/">US 3-digit ZIP codes</a>'); if (!m.world) links.push('<a href="/maps/world-countries/">World</a>');
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(`<!--MORE ${m.key}-->`, links.join(" · ")));
}
const order = [...made.filter((m) => m.world || m.key === "us"), ...made.filter((m) => !m.world && m.key !== "us")];
fs.writeFileSync(path.join(out, "index.html"), page("/maps/", "Free blank and labeled maps of 55 countries: SVG, PNG, CSV", "Maps of states, provinces, regions and counties in 55 countries, and a world map. Blank and labeled SVG and PNG files and lists of ISO codes. Free for any use.", `<h1>Free maps of states, provinces and regions</h1>
<p class="text">A world map and maps of ${made.length - 1} countries, each blank and labeled, as SVG and PNG, with a list of names and ISO codes. Free for any use, also commercial. No account and no credit needed.</p>
<ul class="maps">
${order.map((m) => `<li><a href="${m.url}">${esc(m.world ? "World" : m.country)}</a> <span class="small">${m.nouns}</span></li>`).join("\n")}
</ul>
<h2>Maps that do more</h2>
<ul class="text">
<li><a href="/clickable-map/">Clickable map generator</a>: every region links to its own page on your website. Free.</li>
<li><a href="https://github.com/geoteamjulius/region-maps-svg">All maps on GitHub</a>: SVG, JSON and CSV for developers, also from a CDN. Free.</li>
<li><a href="/3-digit-zip-code-map/">3-digit ZIP code map of the US</a>: zoom to a state and color it from a list of ZIP codes. Free.</li>
<li><a href="/region-map/">Region Map Maker</a>: color a map from numbers in Google Sheets.</li>
<li><a href="/sales-region-map-demo/">Sales Region Map</a>: a paid Odoo module that colors most of these maps from orders and invoices. Try the demo without an account.</li>
<li><a href="/odoo-sales-by-state/">Sales by state in Odoo</a>.</li>
</ul>`, "/maps/world-countries/world-countries-map-labeled.png"));
const kept = read("sitemap.xml").split("\n").filter((l) => !l.includes("/maps/")), end = kept.findIndex((l) => l.includes("</urlset>"));
kept.splice(end, 0, ...["/maps/", ...made.map((m) => m.url)].map((u) => `<url><loc>${SITE}${u}</loc></url>`)); fs.writeFileSync(path.join(root, "sitemap.xml"), kept.join("\n"));
console.log("pages", made.length, new Set(made.map((m) => m.url)).size);

if (process.argv.includes("--png")) {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), "mp-")), port = 9300 + Math.floor(Math.random() * 600), sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}; let ws, id = 0;
    const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
    try {
        let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
        ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (m) => { const d = JSON.parse(m.data); wait[d.id]?.(d.result || d); };
        const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
        const frame = (await send("Page.getFrameTree")).frameTree.frame.id;
        for (const [f, svg, m] of shots) {
            await send("Emulation.setDeviceMetricsOverride", { width: m.w, height: m.h, deviceScaleFactor: 2, mobile: false });
            await send("Page.setDocumentContent", { frameId: frame, html: `<!DOCTYPE html><style>body{margin:0;background:#fff}svg{display:block;width:${m.w}px;height:${m.h}px}</style>${svg}` });
            await send("Runtime.evaluate", { expression: "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))", awaitPromise: true });
            fs.writeFileSync(f, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
        }
        console.log("png", shots.length);
    } finally { ws?.close(); ch.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
}
