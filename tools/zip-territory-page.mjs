// node tools/zip-territory-page.mjs – writes /zip-code-territory-map/index.html (D-211) and its sample files. The style comes from /postcode-territory-map/, so run tools/territory-page.mjs first.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url), root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "zip-code-territory-map"), SITE = "https://geoteam.app", url = "/zip-code-territory-map/", PAY = "https://buy.stripe.com/dRm5kD1ksdXhduU8IF6wE05";
const T = require(path.join(dir, "zip.js")), F = require(path.join(root, "postcode-territory-map/finish.js")), json = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8")), m = json("3-digit-zip-code-map/zip3.json"), places = json("zip-code-territory-map/places.json"), by = T.load(m);
const LIST = "ZIP,Territory\nTX,South Texas\n750-769,North Texas\n790-799,West Texas\n770-775,Houston\nOK,Oklahoma\n747,North Texas\nAR,Arkansas\nLA,Louisiana", r = T.check(LIST, by); if (r.why) throw new Error(r.why);
const s = T.scene(F, m, places, r.owner, by), P = F.plan(r, s.ground, { title: "Sales territories, South Central (sample)", size: "Tabloid", words: T.WORDS, ranges: (l) => T.ranges(l, by), towns: s.towns }), file = path.join(dir, "zip-code-territory-map-sample");
fs.writeFileSync(file + ".svg", F.svg(P)); fs.writeFileSync(file + ".pdf", Buffer.from(await (await F.pdf(P)).arrayBuffer()));
const uk = fs.readFileSync(path.join(root, "postcode-territory-map/index.html"), "utf8"), STYLE = /<style>([\s\S]+?)<\/style>/.exec(uk)[1], TOP = /<header[\s\S]+?<\/header>/.exec(uk)[0], esc = T.esc, kb = Math.round(fs.statSync(file + ".pdf").size / 1024);
const ver = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(root, f), "utf8").replace(/\r/g, "")).digest("hex").slice(0, 8), SCRIPTS = ["3-digit-zip-code-map/map.js", "zip-code-territory-map/zip.js", "postcode-territory-map/finish.js", "postcode-territory-map/order.js"].map((f) => `<script src="/${f}?v=${ver(f)}"></script>`).join("\n");
const title = "ZIP code territory map maker: 5-digit or 3-digit, $19", desc = "Make a sales territory map from ZIP codes, 5-digit or 3-digit. Click the map or paste a list of ZIP codes and reps, see the map for free, and download PDF, SVG and PNG for $19 once.";
const ld = { "@context": "https://schema.org", "@type": "WebApplication", name: "ZIP code territory map maker", description: desc, url: SITE + url, applicationCategory: "BusinessApplication", operatingSystem: "Any", provider: { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` }, offers: { "@type": "Offer", price: "19", priceCurrency: "USD" } };
const seller = /Geoteam, MB, company code[^<]*?Lithuania/.exec(uk)[0];
fs.writeFileSync(path.join(dir, "index.html"), `<!DOCTYPE html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${title}">
<meta property="og:image" content="${SITE}${url}zip-code-territory-map-sample.png">
<link rel="icon" href="/img/logo-96.png">
<style>${STYLE}#map[hidden]{display:none}#map svg{max-height:75vh}#move{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}#move button{padding:4px 12px}#brush[hidden]~#move{display:none}#state,#level{font:inherit;padding:6px 8px;border:1px solid #8b949e;border-radius:6px;background:#fff;max-width:100%}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}
<h1>ZIP code territory map maker</h1>
<p class="text">Divide a city, a state or the whole US between your sales reps, dealers or service teams, by 5-digit or 3-digit ZIP code. Click the map or paste a list, and get one map ready to print. Look at it for free. The finished files cost $19 once, and you download them as soon as you have paid.</p>
<ul class="files"><li><a class="main" href="#try">Make your map now</a></li><li><a href="zip-code-territory-map-sample.pdf">See the sample PDF (${kb} KB)</a></li></ul>
<figure><img src="zip-code-territory-map-sample.png" width="1800" height="${Math.round((1800 * P.H) / P.W)}" alt="Sample map: 3-digit ZIP areas of Texas, Oklahoma, Arkansas and Louisiana in seven colored sales territories, with city names and a legend"></figure>
<p class="text small">A sample with invented territories.</p>
<h2 id="try">Make your map</h2>
<p class="text"><label>Detail: <select id="level"><option value="3">3-digit ZIP areas, for many states</option><option value="5">5-digit ZIP codes, for a city or a few states</option></select></label></p>
<p class="text"><label>Start with a state: <select id="state"><option value="">Choose a state</option><option value="ALL">The whole US</option>${m.st.slice().sort((a, b) => a.n.localeCompare(b.n)).map((q) => `<option value="${q.i}">${esc(q.n)}</option>`).join("")}</select></label></p>
<p class="text"><label for="data">Or paste two columns from your spreadsheet, ZIP code and territory. The list stays in your browser.</label></p>
<textarea id="data" rows="6" spellcheck="false" autocomplete="off" placeholder="TX, South team&#10;300-319, Georgia team&#10;90210, Anna"></textarea>
<p class="text small" id="example" role="status"></p>
<p><button type="button" id="sample" data-list="${esc(LIST).replace(/\n/g, "&#10;")}">Try it with the sample list</button></p>
<p class="text" id="lost" role="status" hidden>Thank you for your payment. Your list is not in this browser, so please paste it again. The files will be ready for you right away.</p>
<p class="text" id="result" role="status"></p>
<div id="brush" hidden><p class="text"><strong>Change the map by clicking.</strong> Choose a territory, then click its ZIP areas, or drag the mouse over them. To add another state, choose it in the list above. To rename a territory, change its name in the box with the list.</p>
<div id="chips" role="group" aria-label="Territory to give ZIP areas to"></div>
<form id="more"><label>New territory <input type="text" id="name" maxlength="60" autocomplete="off" placeholder="Midwest"></label><button type="submit">Add</button></form></div>
<p class="text small" id="say" role="status"></p>
<div id="move" role="group" aria-label="Move the map"><button type="button" data-go="0.6 0 0">Closer</button><button type="button" data-go="1.6667 0 0">Wider</button><button type="button" data-go="1 -0.3 0" aria-label="Left">←</button><button type="button" data-go="1 0.3 0" aria-label="Right">→</button><button type="button" data-go="1 0 -0.3" aria-label="Up">↑</button><button type="button" data-go="1 0 0.3" aria-label="Down">↓</button></div>
<div id="map" hidden></div>
<ul id="legend" tabindex="0" aria-label="Territories and their ZIP areas"></ul>
<ul class="text" id="notes"></ul>
<section id="final" hidden><h3>Your finished map</h3>
<p class="text" id="thanks" role="status" hidden></p>
<div class="set"><label>Title <input type="text" id="final-title" maxlength="120" placeholder="Sales territories" autocomplete="off"></label><label>Paper size <select id="final-size"><option>Letter</option><option selected>Tabloid</option><option>18 x 24 in</option><option>24 x 36 in</option><option>36 x 48 in</option></select></label><label class="tick"><input type="checkbox" id="final-towns" checked> Show cities</label></div>
<img id="final-map" alt="">
<p class="text small" id="final-status" role="status"></p>
<div id="buy"><ul class="files"><li><a class="main" id="pay" href="${PAY}" target="_blank" rel="noopener">Buy and download, $19</a></li></ul>
<p class="text small">You get this map without the word PREVIEW, as PDF, SVG and PNG, with a page that lists the ZIP areas of each territory. One payment, tax included, no account and no subscription. For 12 months you can change the list, the title or the size in this browser and download again. The payment page is run by Stripe and shows the name Old Record Reader, which is our other product. After paying you come back here to the files, so please use this same browser. See <a href="#terms">Terms</a>.</p></div>
<div id="get" hidden><button type="button" data-file="pdf">Download PDF</button><button type="button" data-file="svg">Download SVG</button><button type="button" data-file="png">Download PNG</button></div>
</section>
<noscript><p class="text">The map needs JavaScript.</p></noscript>
<h2>What you get for $19</h2>
<ul class="text">
<li>A PDF from Letter to 36 x 48 inches. The lines stay sharp when printed large.</li>
<li>The same map as SVG, where every ZIP area is a separate shape you can edit, and as PNG for slides.</li>
<li>A page in the PDF with the ZIP codes of each territory.</li>
<li>A check of your list: ZIP codes given to two territories, codes that are not on the map, and areas left without a territory.</li>
<li>12 months of changes in the same browser.</li>
</ul>
<h2>What your list can look like</h2>
<p class="text">3-digit codes (303), ranges (300-319), 5-digit ZIP codes (30301) and states (GA or Georgia) all work, also several in one cell if you put them in quotes. A more exact entry wins: if Texas goes to one rep and 770 to another, 770 goes to the second one. A third column can hold your color, such as #1557a8.</p>
<h2>What the map does not show</h2>
<ul class="text">
<li>With 3 digits, an area with ZIP codes of two reps goes to the one with more of them, and we tell you so. Choose 5 digits to split it.</li>
<li>With 5 digits, one map can hold up to 16 states. ZIP codes for PO boxes or a single company have no area, so they are left out, and we list them.</li>
<li>There are no roads. City names are there where they fit, and you can turn them off.</li>
<li>White places inside a state have no ZIP code area in the Census data, for example deserts, parks and lakes.</li>
<li>Alaska and Hawaii are moved next to the other states and not drawn to the same scale. Puerto Rico and other territories are not on the map.</li>
<li>In crowded cities some labels do not fit on small paper. They are in the list on the second page.</li>
<li>The borders are simplified from the ZIP Code Tabulation Areas of the US Census Bureau. They are close to the postal ones, but not an official USPS map.</li>
</ul>
<h2>Free tools</h2>
<p class="text">The <a href="/3-digit-zip-code-map/">free 3-digit ZIP code map</a> has blank and labeled files and colors areas by a number from your list. For the UK there is a <a href="/postcode-territory-map/">postcode territory map</a>.</p>
<h2 id="terms">Terms</h2>
<p class="text">The files are sold through Link, a service of Stripe, which is the merchant of record: it takes the payment, handles the tax and sends the receipt. The map tool is provided by ${seller}.</p>
<p class="text">You may use the map as you like, also in print and online, as long as the line with the data sources stays with it. If the map does not match your list, we correct it or refund you.</p>
<p class="text">Your list is not sent to us or to Stripe. When you press the button to pay, your browser saves the list for up to 12 months, so that the map is still here when you come back; clear the data of this site to remove it sooner. If the files do not open or are lost, write to <a href="mailto:support@geoteam.app">support@geoteam.app</a> with your receipt and your list. Emails are answered with the help of AI (Claude by Anthropic), and our mailbox is at Google. We delete your list 90 days after the last message about it.</p>
<p class="small">ZIP Code is a trademark of the United States Postal Service. We are not affiliated with it. Borders: US Census Bureau. Cities: Natural Earth.</p>
<p class="small"><a href="/">Our products</a></p>
${SCRIPTS}
</body>
</html>
`);
const sm = path.join(root, "sitemap.xml"), t = fs.readFileSync(sm, "utf8"), line = `<url><loc>${SITE}${url}</loc></url>`; if (!t.includes(line)) fs.writeFileSync(sm, t.replace("</urlset>", `${line}\n</urlset>`));
console.log(P.notes, kb, "KB");
