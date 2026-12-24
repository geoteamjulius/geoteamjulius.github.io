// node tools/uk-area-test.mjs [SHOT_DIR]  – checks the 120 pages of /uk-postcode-map/<area>/: data against the CSV list, links, files, and the tools in a real browser.
import { spawn } from "node:child_process"; import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), UK = path.join(root, "uk-postcode-map"), SITE = "https://geoteamjulius.github.io"; let bad = 0, n = 0;
const ok = (t, c, x = "") => { n++; if (!c) { bad++; if (bad < 25) console.log("FAILED", t, x); } };
const csv = fs.readFileSync(path.join(UK, "uk-postcode-districts.csv"), "utf8").replace(/^\ufeff/, "").trim().split(/\r?\n/).slice(1).map((l) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""))), by = {}; for (const r of csv) (by[r[1]] ||= []).push(r);
const un = (s) => s.replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<"), sm = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8"), main = fs.readFileSync(path.join(UK, "index.html"), "utf8"), links = {}, titles = new Set(), descs = new Set();
for (const [a, rows] of Object.entries(by)) {
    const u = `/uk-postcode-map/${a.toLowerCase()}/`, dir = path.join(root, u), h = fs.readFileSync(path.join(dir, "index.html"), "utf8"), f = `${a.toLowerCase()}-postcode-map`;
    const got = [...h.matchAll(/<tr><td>([A-Z]+\d+)<\/td><td>(.*?)<\/td><td><\/td><td>([\d,]+)</g)].map((m) => [m[1], un(m[2]), m[3].replace(/,/g, "")].join("|"));
    ok(`${a} table`, got.join("\n") === rows.map((r) => [r[0], r[3].replace(/; /g, ", "), r[4]].join("|")).join("\n"), got[0]);
    ok(`${a} total`, h.includes(`${rows.reduce((s, r) => s + +r[4], 0).toLocaleString("en-GB")} postcodes in use`));
    ok(`${a} canonical`, h.includes(`<link rel="canonical" href="${SITE}${u}">`)); ok(`${a} sitemap`, sm.split(`<loc>${SITE}${u}</loc>`).length === 2); ok(`${a} from main`, main.includes(`href="${u}"`));
    ok(`${a} text`, !/undefined|NaN|\(\)|null|RATIO/.test(h.replace(/<script type[\s\S]*?<\/script>/, "")) && h.includes(`value="${a}" selected`)); const t = /<title>(.*?)<\/title>/.exec(h)[1], d = /name="description" content="(.*?)"/.exec(h)[1]; ok(`${a} unique`, !titles.has(t) && !descs.has(d), t); titles.add(t); descs.add(d); ok(`${a} title length`, t.length <= 90, t);
    for (const e of [".svg", ".png", ".pdf"]) ok(`${a}${e}`, fs.existsSync(path.join(dir, f + e)) && fs.statSync(path.join(dir, f + e)).size > 3000);
    const s = fs.readFileSync(path.join(dir, f + ".svg"), "utf8"); ok(`${a} shapes`, rows.every((r) => s.includes(`id="postcode-${r[0]}"`)) && s.includes("Contains OS data"));
    links[a] = [...h.matchAll(/href="(\/[^"#]*)/g)].map((m) => m[1]); for (const l of new Set(links[a])) if (!/^\/(region-map|old-record-reader)\//.test(l)) ok(`${a} link`, fs.existsSync(path.join(root, l, l.endsWith("/") ? "index.html" : "")), l);
}
ok("areas", Object.keys(by).length === 120); for (const a in links) for (const l of links[a]) { const b = /^\/uk-postcode-map\/([a-z]+)\/$/.exec(l); if (b) ok("neighbours both ways", links[b[1].toUpperCase()].includes(`/uk-postcode-map/${a.toLowerCase()}/`), a + b[1]); }

const type = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" }, srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith(path.sep)) f = path.join(f, "index.html"); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": type[path.extname(f)] || "application/octet-stream" }); r.end(b); }); });
await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const base = `http://127.0.0.1:${srv.address().port}`, prof = fs.mkdtempSync(path.join(os.tmpdir(), "ukt-")), port = 9950 + Math.floor(Math.random() * 40), sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}, errors = []; let ws, id = 0;
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
try {
    let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.text); wait[d.id]?.(d.result || d); };
    const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), js = async (e) => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result.value; await send("Runtime.enable"); await send("Page.enable");
    const open = async (u, w) => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 600 }); await send("Page.navigate", { url: "about:blank" }); await send("Page.navigate", { url: base + u }); for (let i = 0; i < 40 && !(await js('Boolean(document.querySelector("#map svg")) && !document.getElementById("tools").hidden')); i++) await sleep(100); };
    for (const a of Object.keys(by)) { await open(`/uk-postcode-map/${a.toLowerCase()}/`, 375);
        const r = await js('(()=>{document.getElementById("sample").click();return [document.querySelectorAll("#map path[data-z]").length,document.querySelectorAll("#list tr").length,document.getElementById("result").textContent,document.querySelectorAll("#bad li").length,document.documentElement.scrollWidth,document.getElementById("view").value].join("|")})()');
        const [p, rows, text, b, sw, v] = r.split("|"), k = by[a].length; ok(`${a} browser`, +p === k && +rows === k && text.startsWith(`${k} of ${k} rows`) && b === "0" && +sw <= 375 && v === a, r); }
    const shot = async (name) => process.argv[2] && fs.writeFileSync(path.join(process.argv[2], name + ".png"), Buffer.from((await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true })).data, "base64"));
    await open("/uk-postcode-map/rg/", 1100); await shot("rg"); await open("/uk-postcode-map/ze/", 375); await shot("ze-phone");
    for (const [u, k] of [["/uk-postcode-map/", 121], ["/london-postcode-map/", 0]]) { await open(u, 1100); const r = await js('(()=>{document.getElementById("sample").click();return document.getElementById("result").textContent+"|"+document.querySelectorAll("#list tr").length})()'); ok(u, /^\d+ of \d+ rows/.test(r) && (!k || r.endsWith(`|${k}`)), r); }
    await open("/uk-postcode-map/#RG", 1100); ok("old #RG links", (await js('document.getElementById("view").value')) === "RG"); ok("script errors", !errors.length, errors[0]);
} finally { ws?.close(); ch.kill(); srv.close(); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
console.log(n, "checks,", bad, "failed"); process.exit(bad ? 1 : 0);
