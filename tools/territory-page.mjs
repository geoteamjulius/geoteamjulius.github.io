// node tools/territory-page.mjs  – writes /postcode-territory-map/index.html (made-to-order map, D-102). Style and header come from /uk-postcode-map/. The sample files are made by teritorijos.py in the private repository.
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "postcode-territory-map"), SITE = "https://geoteam.app", url = "/postcode-territory-map/";
const main = fs.readFileSync(path.join(root, "uk-postcode-map/index.html"), "utf8"), STYLE = /<style>([\s\S]+?)<\/style>/.exec(main)[1].split("\n#map{")[0], TOP = /<header[\s\S]+?<\/header>/.exec(main)[0], kb = (f) => Math.round(fs.statSync(path.join(dir, f)).size / 1024);
const mail = `mailto:support@geoteam.app?subject=${encodeURIComponent("Territory map")}&body=${encodeURIComponent("Title of the map:\nPaper size (A4 to A0):\nCompany name and address for the invoice:\n\nMy list is attached (postcode, territory).\n")}`;
const title = "UK postcode territory map made from your list, £49", desc = "Send a list of postcodes and territories. You get one map with your sales, franchise or delivery areas in colour, as PDF, SVG and PNG. You see a preview before you pay.";
const ld = { "@context": "https://schema.org", "@type": "Service", name: "UK postcode territory map", description: desc, url: SITE + url, areaServed: "United Kingdom", provider: { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` }, offers: { "@type": "Offer", price: "49", priceCurrency: "GBP" } };
fs.writeFileSync(path.join(dir, "index.html"), `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${title}">
<meta property="og:image" content="${SITE}${url}yorkshire-territory-map.png">
<link rel="icon" href="/img/logo-96.png">
<style>${STYLE}
figure img{display:block;width:100%;height:auto;border:1px solid #d5d9de}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}
<h1>Your UK territories on one postcode map</h1>
<p class="text">Send us a list of postcodes and territories: sales reps, franchises, delivery zones or service areas. We draw them as one map, ready to print or put in a document. One map costs £49, and you see a preview before you pay.</p>
<ul class="files"><li><a class="main" href="${mail}">Email your list</a></li><li><a href="yorkshire-territory-map.pdf">See the sample PDF (${kb("yorkshire-territory-map.pdf")} KB)</a></li></ul>
<figure><img src="yorkshire-territory-map.png" width="1800" height="1273" alt="Sample map: Yorkshire postcode districts in seven coloured territories, each with its name, and a legend"></figure>
<p class="text small">A sample with invented territories. It was drawn from <a href="yorkshire-territory-list.csv">this list</a>, which you can also use as a template.</p>
<h2>What you get for £49</h2>
<ul class="text">
<li>A PDF in the size you choose, A4 to A0. The lines stay sharp when printed large.</li>
<li>The same map as SVG, where every district is a separate shape you can edit, and as PNG.</li>
<li>A page with the districts and the number of postcodes in each territory.</li>
<li>A check of your list: districts given to two territories, codes that do not exist, and districts left without a territory.</li>
<li>One round of changes after the preview.</li>
</ul>
<h2>How it works</h2>
<ol class="text">
<li>Email a spreadsheet or CSV file with two columns: postcode and territory. Areas (LS), districts (LS1), ranges (LS1-LS8) and full postcodes all work, also several in one cell. A list with one column of postcodes for each territory is fine too. If you list all of YO for one person and YO15 for another, YO15 goes to the second one. A third column can hold your colour, such as #1557a8.</li>
<li>Within two working days we send a preview with a watermark and the check of your list.</li>
<li>If you like it, we send an invoice for bank transfer to our account in Lithuania. If not, you owe nothing.</li>
<li>After the payment arrives, you get the files without the watermark.</li>
</ol>
<h2>What the map does not show</h2>
<ul class="text">
<li>The smallest unit is the postcode district, such as LS1. A district cannot be split between two territories.</li>
<li>There are no roads or town names, only districts and your territories.</li>
<li>Northern Ireland (BT) is drawn as one area, because its districts are not in the open data. Jersey, Guernsey and the Isle of Man are not on the map.</li>
<li>In crowded cities some district labels do not fit on small paper. They are in the list on the second page.</li>
<li>With more than 12 territories, colours repeat, but never next to each other. If the names do not fit on the map, it shows a number instead and the legend gives the name.</li>
<li>The borders are drawn from the open list of postcodes of Ordnance Survey. They are close to the real ones, but not official.</li>
</ul>
<h2>Do it yourself for free</h2>
<p class="text">The <a href="/uk-postcode-map/">free UK postcode map</a> colours areas or districts by a number from your list, one area at a time, and has files to download for every area.</p>
<h2>Terms</h2>
<p class="text">The offer is for businesses. The seller is Geoteam, MB, company code 307156072 in the Lithuanian Register of Legal Entities, VAT LT100018606114, Česlovo Milošo g. 20, Gailiūnų k., LT-13100 Vilnius district, Lithuania. A UK business pays £49 on our invoice, without Lithuanian VAT; UK reverse-charge VAT may apply on your side. For other countries we tell you the full price with the preview.</p>
<p class="text">You may use the map in your business as you like, also in print and online, as long as the line with the data sources stays with it. If the map does not match the list you sent, we correct it or refund you.</p>
<p class="text">Send only postcodes and territory names, not lists of customers. We use your list to make your map and to answer you, and delete it 90 days after the last message about it. Invoices are kept as long as the law requires. The map is made and emails are answered with the help of AI (Claude by Anthropic), and our mailbox is at Google, so both companies process what you send. To see or delete your data, write to <a href="mailto:support@geoteam.app">support@geoteam.app</a>.</p>
<p class="small">Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026. Used under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>.</p>
<p class="small"><a href="/">Our products</a></p>
</body>
</html>
`);
const sm = path.join(root, "sitemap.xml"), t = fs.readFileSync(sm, "utf8"), line = `<url><loc>${SITE}${url}</loc></url>`; if (!t.includes(line)) fs.writeFileSync(sm, t.replace("</urlset>", `${line}\n</urlset>`));
