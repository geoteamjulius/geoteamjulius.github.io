// node tools/territory-page.mjs  – writes /postcode-territory-map/index.html (made-to-order map, D-102). Style and header come from /uk-postcode-map/. The sample files are made by teritorijos.py in the private repository.
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "postcode-territory-map"), SITE = "https://geoteam.app", url = "/postcode-territory-map/";
const main = fs.readFileSync(path.join(root, "uk-postcode-map/index.html"), "utf8"), STYLE = /<style>([\s\S]+?)<\/style>/.exec(main)[1].split("\n#map{")[0], TOP = /<header[\s\S]+?<\/header>/.exec(main)[0], kb = (f) => Math.round(fs.statSync(path.join(dir, f)).size / 1024);
const mail = `mailto:support@geoteam.app?subject=${encodeURIComponent("Territory map")}&body=${encodeURIComponent("Title of the map:\r\nPaper size (A4 to A0):\r\n\r\nMy list is attached (postcode, territory).\r\n")}`;
const AREAS = fs.readdirSync(path.join(root, "uk-postcode-map/d")).map((f) => f.slice(0, -5)).sort().join(" ") + " BT";
const title = "UK postcode territory map made from your list, £49", desc = "Send a list of postcodes and territories. You get one map with your sales, franchise or delivery areas in colour, as PDF, SVG and PNG. Paste the list to see a preview at once, before you pay.";
const ld = { "@context": "https://schema.org", "@type": "Service", name: "UK postcode territory map", description: desc, url: SITE + url, areaServed: "United Kingdom", provider: { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` }, offers: { "@type": "Offer", price: "49", priceCurrency: "GBP" } };
fs.writeFileSync(path.join(dir, "index.html"), `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="max-image-preview:large">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${title}">
<meta property="og:image" content="${SITE}${url}yorkshire-territory-map.png">
<link rel="icon" href="/img/logo-96.png">
<style>${STYLE}
figure img{display:block;width:100%;height:auto;border:1px solid #d5d9de}
textarea,button{font:inherit;color:inherit;border:1px solid #8b949e;border-radius:6px;background:#fff;padding:6px 10px;max-width:100%}button{cursor:pointer;border-color:#1557a8;color:#1557a8}textarea{display:block;width:100%;max-width:720px;font-size:15px;margin:6px 0 10px}:focus-visible{outline:2px solid #1557a8;outline-offset:2px}
#map{position:relative;margin:12px 0}#map svg{display:block;width:100%;height:auto;max-height:85vh;border:1px solid #d5d9de}#map path:hover{fill-opacity:.7}#tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #c4c7c5;border-radius:6px;padding:4px 8px;font-size:14px;max-width:260px}#tip[hidden]{display:none}
#legend{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:6px 24px;padding:0;list-style:none;font-size:15px;max-height:320px;overflow-y:auto}#legend span{display:block;margin-left:21px;color:#59636e;font-size:14px;overflow-wrap:anywhere}#legend i{display:inline-block;width:14px;height:14px;margin-right:7px;border:1px solid #2f3a45;vertical-align:-2px}#notes{font-size:15px;max-height:220px;overflow-y:auto}#legend:empty,#notes:empty{display:none}#ask{border:1px solid #d5d9de;border-radius:6px;padding:4px 16px;max-width:720px;margin:12px 0}#ask fieldset{border:0;padding:0;margin:0}#ask label{display:block;margin:10px 0}#ask input,#ask select{display:block;font:inherit;border:1px solid #8b949e;border-radius:6px;padding:6px 10px;background:#fff;width:100%;max-width:420px;box-sizing:border-box}#ask select{width:auto}#ask button{background:#1557a8;color:#fff;padding:8px 18px}#sent:empty,#ask[hidden],#mail[hidden]{display:none}#order[hidden],#tools[hidden],#quick[hidden]{display:none}#read:empty{display:none}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}
<h1>Your UK territories on one postcode map</h1>
<p class="text">Send us a list of postcodes and territories: sales reps, franchises, delivery zones or service areas. We draw them as one map, ready to print or put in a document. One map costs £49, and you see a preview before you pay.</p>
<ul class="files"><li><a class="main" href="#try">See your own map now</a></li><li><a href="${mail}">Email your list</a></li><li><a href="yorkshire-territory-map.pdf">See the sample PDF (${kb("yorkshire-territory-map.pdf")} KB)</a></li></ul>
<p class="text small">Paste your list below, see the map at once and send it to us from this page. Or write to support@geoteam.app and attach the file.</p>
<figure><img src="yorkshire-territory-map.png" width="1800" height="1273" alt="Sample map: Yorkshire postcode districts in seven coloured territories, each with its name, and a legend"></figure>
<p class="text small">A sample with invented territories. It was drawn from <a href="yorkshire-territory-list.csv">this list</a>, which you can also use as a template.</p>
<h2 id="try" data-areas="${AREAS}">See your own map now</h2>
<p class="text"><label for="data">Paste two columns from your spreadsheet, postcode and territory, or type them with a comma between. The list stays in your browser until you send it to us.</label></p>
<textarea id="data" rows="7" spellcheck="false" autocomplete="off" placeholder="LS, North team&#10;BD1-BD12, North team&#10;S1, South team"></textarea>
<p><button type="button" id="sample">Try it with the sample list</button></p>
<p class="text" id="result" role="status"></p>
<div id="map"></div>
<ul id="legend" tabindex="0" aria-label="Territories and their districts"></ul>
<p class="text small" id="read"></p>
<ul class="text" id="notes"></ul>
<div id="order" hidden><p class="text" id="quick">This is a quick preview. The finished map also has district labels, territory borders and a legend, and we check it before we send it.</p>
<form id="ask" data-key="285b7436-b106-4ad6-8e6f-5f98732a97e9" method="post" novalidate hidden><h3>Get the finished map as a free preview</h3><fieldset>
<label>Your email <input type="email" name="email" autocomplete="email" maxlength="200" required></label>
<label>Title of the map (optional) <input type="text" name="title" maxlength="120" placeholder="Sales territories 2027"></label>
<label>Paper size <select name="size"><option>A4</option><option selected>A3</option><option>A2</option><option>A1</option><option>A0</option></select></label>
<label>Anything we should know? (optional) <textarea name="message" rows="3" maxlength="2000"></textarea></label>
<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" style="display:none" aria-hidden="true">
<button type="submit">Send this list to us</button></fieldset>
<p class="small">We send the list with only the columns used here. You get the preview by email within two working days, and pay £49 only if you want the finished files. The form is delivered by Web3Forms, see <a href="#terms">Terms</a>.</p></form>
<p class="text" id="sent" role="status"></p><ul class="files"><li id="mail"><a class="main" id="send" href="${mail}">Email this list to us</a></li></ul><p id="tools"><button type="button" id="copy">Copy the list</button> <button type="button" id="save">Save the list as CSV</button> <span class="small" id="copied" role="status"></span></p><p class="text small"><span id="how"></span> The email goes to support@geoteam.app. You pay only after you have seen the finished preview.</p></div>
<noscript><p class="text">The preview needs JavaScript. You can also email us the list.</p></noscript>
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
<li>Paste your list above and send it from this page, or email a spreadsheet or CSV file with two columns: postcode and territory. Areas (LS), districts (LS1), ranges (LS1-LS8) and full postcodes all work, also several in one cell. A list with one column of postcodes for each territory is fine too. List what belongs to a territory, not what is left out. If you list all of YO for one person and YO15 for another, YO15 goes to the second one. A third column can hold your colour, such as #1557a8.</li>
<li>Within two working days we send a preview of the finished map with a watermark and the check of your list.</li>
<li>If you like it, we send an invoice. A UK business pays in pounds, by card on a page run by Stripe or by bank transfer to our account in Lithuania. For other countries it is a bank transfer. If you do not like it, you owe nothing.</li>
<li>After the payment arrives, you get the files without the watermark.</li>
</ol>
<h2>What the map does not show</h2>
<ul class="text">
<li>The smallest unit is the postcode district, such as LS1. A district cannot be split between two territories.</li>
<li>In central London the letter after the number is left out: EC1A and EC1V are both EC1, so they cannot go to different territories.</li>
<li>There are no roads or town names, only districts and your territories.</li>
<li>Northern Ireland (BT) is drawn as one area, because its districts are not in the open data. Jersey, Guernsey and the Isle of Man are not on the map. Neither are six districts on small islands: TR22, TR23, TR25, KA28, PA41 and PH42.</li>
<li>In crowded cities some district labels do not fit on small paper. They are in the list on the second page.</li>
<li>With more than 12 territories, colours repeat, but never next to each other. If the names do not fit on the map, or parts of a territory with a repeated colour lie apart, it shows numbers instead and the legend gives the names.</li>
<li>The borders are drawn from the open list of postcodes of Ordnance Survey. They are close to the real ones, but not official.</li>
</ul>
<h2>Do it yourself for free</h2>
<p class="text">The <a href="/uk-postcode-map/">free UK postcode map</a> colours areas or districts by a number from your list, one area at a time, and has files to download for every area.</p>
<h2 id="terms">Terms</h2>
<p class="text">The offer is for businesses. The seller is Geoteam, MB, company code 307156072 in the Lithuanian Register of Legal Entities, VAT LT100018606114, Česlovo Milošo g. 20, Gailiūnų k., LT-13100 Vilnius district, Lithuania. A UK business pays £49 on our invoice, without Lithuanian VAT; UK reverse-charge VAT may apply on your side. For other countries we tell you the full price with the preview.</p>
<p class="text">You may use the map in your business as you like, also in print and online, as long as the line with the data sources stays with it. If the map does not match the list you sent, we correct it or refund you.</p>
<p class="text">Send only postcodes and territory names, not lists of customers. We use your list to make your map and to answer you, and delete it 90 days after the last message about it. Invoices are kept as long as the law requires. The map is made and emails are answered with the help of AI (Claude by Anthropic), and our mailbox is at Google, so both companies process what you send. If you use the form on this page, <a href="https://web3forms.com/privacy">Web3Forms</a>, a service run from India on Amazon Web Services, delivers it to our mailbox. It may record your IP address, browser and the time of sending, may pass your IP and email address to spam-filter providers, and deletes its copy after three years by default, or earlier if you ask us. If you pay by card, Stripe takes the payment and we do not see your full card number. To see or delete your data, write to <a href="mailto:support@geoteam.app">support@geoteam.app</a>.</p>
<p class="small">Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026. Used under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>.</p>
<p class="small"><a href="/">Our products</a></p>
<script src="/3-digit-zip-code-map/map.js"></script>
<script src="preview.js"></script>
</body>
</html>
`);
const sm = path.join(root, "sitemap.xml"), t = fs.readFileSync(sm, "utf8"), line = `<url><loc>${SITE}${url}</loc></url>`; if (!t.includes(line)) fs.writeFileSync(sm, t.replace("</urlset>", `${line}\n</urlset>`));
