// node tools/territory-page.mjs  – writes /postcode-territory-map/index.html (files at once for £19, D-201, or made by us for £49, D-102). Style and header come from /uk-postcode-map/. The sample files are made by teritorijos.py in the private repository.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; // versions: a new page never runs an old script from the cache
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "postcode-territory-map"), SITE = "https://geoteam.app", url = "/postcode-territory-map/";
const main = fs.readFileSync(path.join(root, "uk-postcode-map/index.html"), "utf8"), STYLE = /<style>([\s\S]+?)<\/style>/.exec(main)[1].split("\n#map{")[0], TOP = /<header[\s\S]+?<\/header>/.exec(main)[0], ver = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(dir, f), "utf8").replace(/\r/g, "")).digest("hex").slice(0, 8), kb = (f) => Math.round(fs.statSync(path.join(dir, f)).size / 1024);
const mail = `mailto:support@geoteam.app?subject=${encodeURIComponent("Territory map")}&body=${encodeURIComponent("Title of the map:\r\nPaper size (A4 to A0):\r\n\r\nMy list is attached (postcode, territory).\r\n")}`;
const CODES = fs.readdirSync(path.join(root, "uk-postcode-map/d")).map((f) => f.slice(0, -5)).sort(), AREAS = CODES.join(" ") + " BT", TOWNS = CODES.map((a) => `<option value="${a}">${JSON.parse(fs.readFileSync(path.join(root, "uk-postcode-map/d", a + ".json"), "utf8")).title.replace(" postcode districts", "")}</option>`).join("");
const title = "UK postcode mapping: your territories from a list, £19", desc = "Paste a list of postcodes and territories and see your sales, franchise or delivery areas on one map. The finished map as PDF, SVG and PNG costs £19, and you download it at once.", PAY = "https://buy.stripe.com/6oUfZhgfmaL53UkbUR6wE04";
const ld = { "@context": "https://schema.org", "@type": "WebApplication", name: "UK postcode territory map", description: desc, url: SITE + url, applicationCategory: "BusinessApplication", operatingSystem: "Any", provider: { "@type": "Organization", name: "MB Geoteam", url: `${SITE}/` }, offers: { "@type": "Offer", price: "19", priceCurrency: "GBP" } };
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
#map{position:relative;margin:12px 0}#map svg{display:block;width:100%;height:auto;max-height:85vh;border:1px solid #d5d9de}#move{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}#move button{padding:4px 12px}#brush[hidden]~#move{display:none}#map path{cursor:pointer}#map path:hover{fill-opacity:.7}#area{font:inherit;padding:6px 8px;border:1px solid #8b949e;border-radius:6px;background:#fff;max-width:100%}#brush[hidden],#say:empty,#example:empty{display:none}#chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}#chips button{border-color:#8b949e;color:inherit;display:flex;align-items:center}#chips button[aria-pressed=true]{border-color:#1557a8;box-shadow:0 0 0 1px #1557a8;font-weight:600}#chips i{display:inline-block;width:16px;height:16px;margin-right:8px;border:1px solid #2f3a45;border-radius:3px}#more{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:0 0 6px}#more input{display:block;font:inherit;border:1px solid #8b949e;border-radius:6px;padding:6px 10px;max-width:100%}#tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #c4c7c5;border-radius:6px;padding:4px 8px;font-size:14px;max-width:260px}#tip[hidden]{display:none}
#legend{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:6px 24px;padding:0;list-style:none;font-size:15px;max-height:320px;overflow-y:auto}#legend span{display:block;margin-left:21px;color:#59636e;font-size:14px;overflow-wrap:anywhere}#legend i{display:inline-block;width:14px;height:14px;margin-right:7px;border:1px solid #2f3a45;vertical-align:-2px}#notes{font-size:15px;max-height:220px;overflow-y:auto}#legend:empty,#notes:empty{display:none}#ask{border:1px solid #d5d9de;border-radius:6px;padding:4px 16px;max-width:720px;margin:12px 0}#ask fieldset{border:0;padding:0;margin:0}#ask label{display:block;margin:10px 0}#ask input,#ask select{display:block;font:inherit;border:1px solid #8b949e;border-radius:6px;padding:6px 10px;background:#fff;width:100%;max-width:420px;box-sizing:border-box}#ask select{width:auto}#ask button{background:#1557a8;color:#fff;padding:8px 18px}#sent:empty,#ask[hidden],#mail[hidden]{display:none}#order[hidden],#tools[hidden],#final [hidden],#final[hidden],#lost[hidden]{display:none}#final{border-top:1px solid #d5d9de;margin-top:28px}#final-map{display:block;width:100%;height:auto;max-height:90vh;object-fit:contain;object-position:left top;margin:8px 0}#final-map:not([src]){display:none}#final .set{display:flex;flex-wrap:wrap;gap:10px 20px;margin:0 0 12px}#final .set label{flex:0 1 320px}#final .set input,#final .set select{display:block;font:inherit;border:1px solid #8b949e;border-radius:6px;padding:6px 10px;background:#fff;max-width:100%}#final .set input{width:100%}#final .set .tick{align-self:end;padding:6px 0}#final .set .tick input{display:inline;width:auto;margin-right:4px}#final button:disabled{opacity:.5}#thanks{background:#e9f6ec;border-radius:6px;padding:10px 14px}#get{display:flex;flex-wrap:wrap;gap:10px}#get button{background:#1557a8;color:#fff;padding:8px 18px}#us{max-width:720px;margin:24px 0}#us summary{cursor:pointer;color:#1557a8}#read:empty{display:none}
</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}
<h1>UK postcode mapping: your territories on one map</h1>
<p class="text">Paste a list of postcodes and territories, or click districts on the map: sales reps, franchises, delivery zones or service areas. This page draws them as one map, ready to print or put in a document. Look at it for free. The finished files cost £19 once, and you download them as soon as you have paid.</p>
<ul class="files"><li><a class="main" href="#try">See your own map now</a></li><li><a href="yorkshire-territory-map.pdf">See the sample PDF (${kb("yorkshire-territory-map.pdf")} KB)</a></li></ul>
<figure><img src="yorkshire-territory-map.png" width="1800" height="1273" alt="Sample map: Yorkshire postcode districts in seven coloured territories, each with its name, and a legend"></figure>
<p class="text small">A sample with invented territories. It was drawn from <a href="yorkshire-territory-list.csv">this list</a>, which you can also use as a template.</p>
<h2 id="try" data-areas="${AREAS}">See your own map now</h2>
<p class="text"><label for="data">Paste two columns from your spreadsheet, postcode and territory, or type them with a comma between. The list stays in your browser.</label></p>
<textarea id="data" rows="7" spellcheck="false" autocomplete="off" placeholder="LS, North team&#10;BD1-BD12, North team&#10;S1, South team"></textarea>
<p class="text small" id="example" role="status"></p>
<p><button type="button" id="sample">Try it with the sample list</button></p>
<p class="text"><label>No list? Start with a postcode area and click: <select id="area"><option value="">Choose an area</option>${TOWNS}</select></label></p>
<p class="text" id="lost" role="status" hidden>Thank you for your payment. Your list is not in this browser, so please paste it again. The files will be ready for you right away.</p>
<p class="text" id="result" role="status"></p>
<div id="brush" hidden><p class="text"><strong>Change the map by clicking.</strong> Choose a territory, then click its districts, or drag the mouse over them. To add another postcode area, choose it in the list above. To rename a territory, change its name in the box with the list.</p>
<div id="chips" role="group" aria-label="Territory to give districts to"></div>
<form id="more"><label>New territory <input type="text" id="name" maxlength="60" autocomplete="off" placeholder="Van 3"></label><button type="submit">Add</button></form></div>
<p class="text small" id="say" role="status"></p>
<div id="move" role="group" aria-label="Move the map"><button type="button" data-go="0.6 0 0">Closer</button><button type="button" data-go="1.6667 0 0">Wider</button><button type="button" data-go="1 -0.3 0" aria-label="Left">←</button><button type="button" data-go="1 0.3 0" aria-label="Right">→</button><button type="button" data-go="1 0 -0.3" aria-label="Up">↑</button><button type="button" data-go="1 0 0.3" aria-label="Down">↓</button></div>
<div id="map"></div>
<ul id="legend" tabindex="0" aria-label="Territories and their districts"></ul>
<p class="text small" id="read"></p>
<ul class="text" id="notes"></ul>
<section id="final" hidden><h3>Your finished map</h3>
<p class="text" id="thanks" role="status" hidden></p>
<div class="set"><label>Title <input type="text" id="final-title" maxlength="120" placeholder="Sales territories" autocomplete="off"></label><label>Paper size <select id="final-size"><option>A4</option><option selected>A3</option><option>A2</option><option>A1</option><option>A0</option></select></label><label class="tick"><input type="checkbox" id="final-towns" checked> Show towns</label></div>
<img id="final-map" alt="">
<p class="text small" id="final-status" role="status"></p>
<div id="buy"><ul class="files"><li><a class="main" id="pay" href="${PAY}" target="_blank" rel="noopener">Buy and download, £19</a></li></ul>
<p class="text small">You get this map without the word PREVIEW, as PDF, SVG and PNG, with a page that lists the districts of each territory. One payment, tax included, no account. For 12 months you can change the list, the title or the size in this browser and download again. The payment page is run by Stripe and shows the name Old Record Reader, which is our other product. After paying you come back here to the files, so please use this same browser. See <a href="#terms">Terms</a>.</p></div>
<div id="get" hidden><button type="button" data-file="pdf">Download PDF</button><button type="button" data-file="svg">Download SVG</button><button type="button" data-file="png">Download PNG</button></div>
</section>
<div id="order" hidden><details id="us"><summary>Rather have us make it from your file? £49, with an invoice</summary>
<p class="text">The map is the same, but we do the work: we read your spreadsheet as it is, look over the result, send you a preview by email and make one round of changes. You pay only after you have seen it, on an invoice, by card or bank transfer.</p>
<form id="ask" data-key="285b7436-b106-4ad6-8e6f-5f98732a97e9" method="post" novalidate hidden><h3>Send us your list</h3><fieldset>
<label>Your email <input type="email" name="email" autocomplete="email" maxlength="200" required></label>
<label>Title of the map (optional) <input type="text" name="title" maxlength="120" placeholder="Sales territories 2027"></label>
<label>Paper size <select name="size"><option>A4</option><option selected>A3</option><option>A2</option><option>A1</option><option>A0</option></select></label>
<label>Anything we should know? (optional) <textarea name="message" rows="3" maxlength="2000"></textarea></label>
<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" style="display:none" aria-hidden="true">
<button type="submit">Send this list to us</button></fieldset>
<p class="small">We send the list with only the columns used here. You get the preview by email within two working days, and pay £49 only if you want the finished files. The form is delivered by Web3Forms, see <a href="#terms">Terms</a>.</p></form>
<p class="text" id="sent" role="status"></p><ul class="files"><li id="mail"><a class="main" id="send" href="${mail}">Email this list to us</a></li></ul><p id="tools"><button type="button" id="copy">Copy the list</button> <button type="button" id="save">Save the list as CSV</button> <span class="small" id="copied" role="status"></span></p><p class="text small"><span id="how"></span> The email goes to support@geoteam.app. You pay only after you have seen the finished preview.</p></details></div>
<noscript><p class="text">The preview needs JavaScript. You can also email us the list.</p></noscript>
<h2>What you get for £19</h2>
<ul class="text">
<li>A PDF in the size you choose, A4 to A0. The lines stay sharp when printed large.</li>
<li>The same map as SVG, where every district is a separate shape you can edit, and as PNG.</li>
<li>A page in the PDF with the districts and the number of postcodes in each territory.</li>
<li>A check of your list: districts given to two territories, codes that do not exist, and districts left without a territory.</li>
<li>12 months of changes: correct the list and download the files again in the same browser.</li>
</ul>
<h2>How it works</h2>
<ol class="text">
<li>Paste your list above, or choose a postcode area and click the districts of each territory. In a list, areas (LS), districts (LS1), ranges (LS1-LS8) and full postcodes all work, also several in one cell. A list with one column of postcodes for each territory is fine too. List what belongs to a territory, not what is left out. If you list all of YO for one person and YO15 for another, YO15 goes to the second one. A third column can hold your colour, such as #1557a8.</li>
<li>Look at the finished map with the word PREVIEW across it, and at the notes about your list. Change the list, the title or the paper size until you like it.</li>
<li>Pay £19 by card, Apple Pay or Google Pay. You come back to this page and download the files.</li>
</ol>
<h2>What the map does not show</h2>
<ul class="text">
<li>The smallest unit is the postcode district, such as LS1. A district cannot be split between two territories.</li>
<li>In central London the letter after the number is left out: EC1A and EC1V are both EC1, so they cannot go to different territories.</li>
<li>There are no roads. Town names are there where they fit, and you can turn them off.</li>
<li>Northern Ireland (BT) is drawn as one area, because its districts are not in the open data. Jersey, Guernsey and the Isle of Man are not on the map. Neither are six districts on small islands: TR22, TR23, TR25, KA28, PA41 and PH42.</li>
<li>In crowded cities some district labels do not fit on small paper. They are in the list on the second page.</li>
<li>With more than 12 territories, colours repeat, but never next to each other. If the names do not fit on the map, or parts of a territory with a repeated colour lie apart, it shows numbers instead and the legend gives the names.</li>
<li>The borders are drawn from the open list of postcodes of Ordnance Survey. They are close to the real ones, but not official.</li>
</ul>
<h2>Do it yourself for free</h2>
<p class="text">The <a href="/uk-postcode-map/">free UK postcode map</a> colours areas or districts by a number from your list, one area at a time, and has files to download for every area.</p>
<h2 id="terms">Terms</h2>
<p class="text">The £19 files are sold through Link, a service of Stripe, which is the merchant of record: it takes the payment, handles the tax and sends the receipt. The map tool is provided by Geoteam, MB, whose details are below. The £49 service is for businesses only, and there we are the seller: Geoteam, MB, company code 307156072 in the Lithuanian Register of Legal Entities, VAT LT100018606114, Česlovo Milošo g. 20, Gailiūnų k., LT-13100 Vilnius district, Lithuania. For the £49 service a UK business pays on our invoice, by card or bank transfer, without Lithuanian VAT; UK reverse-charge VAT may apply on your side. For other countries it is a bank transfer, and we tell you the full price with the preview.</p>
<p class="text">You may use the map as you like, also in print and online, as long as the line with the data sources stays with it. If the map does not match the list you sent, we correct it or refund you.</p>
<p class="text">If you buy the files here, your list is not sent to us or to Stripe. When you press the button to pay, your browser saves the list for up to 12 months, so that the map is still here when you come back; clear the data of this site to remove it sooner. If the files do not open or are lost, write to us with your receipt and your list. If you send us a list for the £49 service, send only postcodes and territory names, not lists of customers. We use it to make your map and to answer you, and delete it 90 days after the last message about it. Invoices are kept as long as the law requires. The map is made and emails are answered with the help of AI (Claude by Anthropic), and our mailbox is at Google, so both companies process what you send. If you use the form on this page, <a href="https://web3forms.com/privacy">Web3Forms</a>, a service run from India on Amazon Web Services, delivers it to our mailbox. It may record your IP address, browser and the time of sending, may pass your IP and email address to spam-filter providers, and deletes its copy after three years by default, or earlier if you ask us. If you pay by card, Stripe takes the payment and we do not see your full card number. To see or delete your data, write to <a href="mailto:support@geoteam.app">support@geoteam.app</a>.</p>
<p class="small">Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026. Used under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>.</p>
<p class="small"><a href="/">Our products</a></p>
<script src="/3-digit-zip-code-map/map.js?v=${ver("../3-digit-zip-code-map/map.js")}"></script>
${["preview.js", "finish.js", "order.js"].map((f) => `<script src="${f}?v=${ver(f)}"></script>`).join("\n")}
</body>
</html>
`);
const sm = path.join(root, "sitemap.xml"), t = fs.readFileSync(sm, "utf8"), line = `<url><loc>${SITE}${url}</loc></url>`; if (!t.includes(line)) fs.writeFileSync(sm, t.replace("</urlset>", `${line}\n</urlset>`));
