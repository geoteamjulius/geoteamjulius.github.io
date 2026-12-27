// node tools/territory-test.mjs [output folder] – the request form of /postcode-territory-map/ in headless Chrome. Nothing is sent: fetch to Web3Forms is replaced.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http"; import crypto from "node:crypto";
const root = path.resolve(import.meta.dirname, ".."), out = process.argv[2] || os.tmpdir(), prof = fs.mkdtempSync(path.join(os.tmpdir(), "tt-")), port = 9300 + Math.floor(Math.random() * 600);
const type = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const srv = http.createServer((q, s) => { let p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (p.endsWith(path.sep)) p += "index.html"; if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": type[path.extname(p)] || "text/plain" }); s.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r)); const base = `http://127.0.0.1:${srv.address().port}/postcode-territory-map/`;
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}, errs = []; let ws, id = 0;
try {
    let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait[d.id]?.(d.result || d); else if (d.method === "Runtime.exceptionThrown" || (d.method === "Runtime.consoleAPICalled" && d.params.type === "error")) errs.push(JSON.stringify(d.params).slice(0, 400)); };
    const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const run = async (e) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? "ERROR " + JSON.stringify(r.exceptionDetails).slice(0, 600) : r.result?.value; };
    const size = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    const shot = async (n) => fs.writeFileSync(path.join(out, n), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
    await send("Runtime.enable"); await send("Page.enable"); await size(375, 812);
    let bad = 0, n = 0; const ok = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log("FAILED", name, JSON.stringify(got), JSON.stringify(want)); } };
    await send("Page.navigate", { url: base }); for (let i = 0; i < 40; i++) { await sleep(250); if (await run("return typeof TERRITORY === 'object' && document.readyState === 'complete'") === true) break; }
    await run(`window.posts = []; window.reply = 200; const real = window.fetch; window.fetch = async (u, o) => { if (!String(u).includes('web3forms')) return real(u, o); posts.push(Object.fromEntries(o.body)); return new Response(JSON.stringify({ success: reply === 200 }), { status: reply }); };
      window.$ = (i) => document.getElementById(i); window.nap = (t) => new Promise((r) => setTimeout(r, t));
      window.put = async (t) => { $('us').open = true; $('data').value = t; $('data').dispatchEvent(new Event('input')); await nap(400); for (let i = 0; i < 60 && /Loading/.test($('result').textContent); i++) await nap(100); };
      window.press = async () => { $('ask').querySelector('button').click(); await nap(150); return $('sent').textContent; };
      window.see = () => ['order', 'ask', 'mail', 'tools'].map((i) => $(i).getClientRects().length > 0);`);
    ok("empty page", await run("return see()"), [false, false, false, false]);
    ok("list read", await run("await put('Customer,Postcode,Rep\\nAcme,LS1,Anna\\nBeta,LS2,Anna\\nGamma,BD1,Tom'); return see()"), [true, true, false, true]);
    ok("no sideways scroll", await run("return document.documentElement.scrollWidth <= innerWidth"), true);
    await run("$('ask').scrollIntoView()"); await shot("territory-form.png");
    ok("no email", await run("return [await press(), posts.length]"), ["Please enter a valid email address.", 0]);
    ok("changed list", await run("$('ask').email.value = 'a@b.co'; $('data').value += '\\nHX1,Tom'; return [await press(), posts.length]"), ["The list has just changed. Please look at the new map and send it again.", 0]);
    ok("fields kept", await run("await put('Customer,Postcode,Rep\\nAcme,LS1,Anna\\nBeta,LS2,Anna\\nGamma,BD1,Tom'); return [$('ask').email.value, $('sent').textContent]"), ["a@b.co", ""]);
    ok("server error", await run("reply = 500; const t = await press(); reply = 200; return [t.slice(0, 20), $('ask').email.value, $('ask').querySelector('fieldset').disabled]"), ["Something went wrong", "a@b.co", false]);
    ok("sent", await run("posts.length = 0; $('ask').elements.title.value = 'My map'; const t = await press(); const p = posts[0]; return [t.slice(0, 29), posts.length, p.subject, p.email, p.title, p.size, p.list, p.rows]"), ["Thank you, we have your list.", 1, "Territory map request", "a@b.co", "My map", "A3", "Postcode;Territory\nLS1, LS2;Anna\nBD1;Tom", "3"]);
    ok("unreadable list", await run("await put('hello\\nworld'); return see()"), [true, false, true, false]);
    ok("too long for the form", await run("await put(Array.from({ length: 1200 }, (_, i) => 'LS' + (i % 29 + 1) + ' ' + (i % 9 + 1) + 'AB,' + 'x'.repeat(60) + i).join('\\n')); return see()"), [true, false, true, true]);
    /* The finished map and the files. Payment is not tested here: the page only sees the address that Stripe sends the buyer back to. */
    await run(`window.blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { const u = mk(b); blobs[u] = b; return u; };
      window.saved = []; const real = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { saved.push([this.download, blobs[this.href]]); } else { real.call(this); } };
      window.ready = async () => { for (let i = 0; i < 150; i++) { await nap(100); if (/^A\\d, /.test($('final-status').textContent)) return true; } return $('final-status').textContent; };
      window.shown = (i) => $(i).getClientRects().length > 0;`);
    ok("finished map drawn", await run("await put('LS1-LS20,Anna\\nBD,Tom'); $('us').open = false; return [await ready(), $('final-map').naturalWidth > 1000, shown('buy'), shown('get'), shown('thanks')]"), [true, true, true, false, false]);
    ok("no sideways scroll with the finished map", await run("return document.documentElement.scrollWidth <= innerWidth"), true);
    await run("$('final').scrollIntoView()"); await shot("territory-final.png");
    ok("nothing is saved before payment", await run("$('get').querySelector('button').click(); await nap(300); return saved.length"), 0);
    ok("pay opens Stripe and keeps the list", await run("$('final-title').value = 'My \\u0141\\u00f3d\\u017a map'; let go = null; $('pay').addEventListener('click', (e) => { go = [e.defaultPrevented, $('pay').href.startsWith('https://buy.stripe.com/')]; e.preventDefault(); }, { once: true }); $('pay').click(); return [go, JSON.parse(localStorage.getItem('territory-order')).text]"), [[false, true], "LS1-LS20,Anna\nBD,Tom"]);
    ok("pay waits for a changed list", await run("$('data').value += '\\nHX,Zoe'; let go = null; $('pay').addEventListener('click', (e) => { go = e.defaultPrevented; e.preventDefault(); }, { once: true }); $('pay').click(); return go"), true);
    const open = async (q) => { await send("Page.navigate", { url: "about:blank" }); await sleep(200); await send("Page.navigate", { url: base + q }); for (let i = 0; i < 40; i++) { await sleep(250); if (await run("return typeof FINISH === 'object' && document.readyState === 'complete'") === true) break; }
      await run(`window.$ = (i) => document.getElementById(i); window.nap = (t) => new Promise((r) => setTimeout(r, t)); window.blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { const u = mk(b); blobs[u] = b; return u; };
      window.saved = []; HTMLAnchorElement.prototype.click = function () { saved.push([this.download, blobs[this.href]]); }; window.shown = (i) => $(i).getClientRects().length > 0;
      window.ready = async () => { for (let i = 0; i < 150; i++) { await nap(100); if (/^A\\d, /.test($('final-status').textContent) && !$('get').querySelector('button').disabled) return true; } return $('final-status').textContent; };
      window.file = async (n) => { saved.length = 0; $('get').querySelector('[data-file=' + n + ']').click(); for (let i = 0; i < 200 && !saved.length; i++) await nap(100); const [name, b] = saved[0], u = new Uint8Array(await b.arrayBuffer()); return { name, size: u.length, head: new TextDecoder('latin1').decode(u.slice(0, 8)), text: new TextDecoder('latin1').decode(u) }; };`); };
    await open("?paid=hello"); ok("a wrong address opens nothing", await run("return [JSON.parse(localStorage.getItem('territory-paid')), location.search, $('data').value.length > 0, await ready() && shown('buy')]"), [null, "", true, true]);
    await open("?paid=cs_test_a1B2c3D4e5F6g7H8"); ok("back from the payment", await run("return [$('data').value, $('final-title').value, await ready(), shown('buy'), shown('get'), shown('thanks'), location.search]"), ["LS1-LS20,Anna\nBD,Tom", "My \u0141\u00f3d\u017a map", true, false, true, true, ""]);
    await run("$('final').scrollIntoView()"); await shot("territory-paid.png");
    ok("PDF with other letters", await run("const f = await file('pdf'); window.keep = f; return [f.head, /DCTDecode/.test(f.text), (f.text.match(/Type\\/Page\\//g) || []).length]"), ["%PDF-1.5", true, 2]);
    ok("PDF with lines", await run("$('final-title').value = 'North & South'; $('final-title').dispatchEvent(new Event('input')); await nap(700); await ready(); const f = await file('pdf'); return [f.name, f.head, /DCTDecode/.test(f.text), f.size > 20000]"), ["North-South.pdf", "%PDF-1.5", false, true]);
    ok("SVG without the mark", await run("const f = await file('svg'); const d = new DOMParser().parseFromString(f.text, 'image/svg+xml'); return [/PREVIEW/.test(f.text), d.querySelector('parsererror') === null, d.querySelectorAll('#districts path[id^=postcode-LS]').length, d.querySelectorAll('#territory-names text').length]"), [false, true, 29, 2]);
    ok("PNG", await run("const f = await file('png'); return [f.head.slice(1, 4), f.size > 100000]"), ["PNG", true]);
    await run("localStorage.clear()"); await open("?paid=cs_test_a1B2c3D4e5F6g7H8"); ok("paid in another browser", await run("const a = shown('lost'); $('data').value = 'LS,Anna'; $('data').dispatchEvent(new Event('input')); await nap(400); return [a, await ready(), shown('lost'), shown('get')]"), [true, true, false, true]);
    await run("localStorage.setItem('territory-paid', JSON.stringify({ at: Date.now() - 31 * 864e5, id: 'x' }))"); await open(""); ok("31 days later", await run("return [localStorage.getItem('territory-paid'), $('buy').hidden]"), [null, false]);
    await run("localStorage.clear()"); await open("?area=TN"); ok("example of one area", await run("return [await (async () => { for (let i = 0; i < 100; i++) { await nap(100); if (/^A\\d, /.test($('final-status').textContent)) return true; } })(), $('data').value.split('\\n').length, /^TN1, (West|East|North|South) team/.test($('data').value), $('legend').children.length, $('example').textContent.slice(0, 18)]"), [true, 40, true, 2, "This is an example"]); await run("$('final').scrollIntoView()"); await shot("territory-area.png");
    await open("?area=XX"); ok("unknown area", await run("await nap(500); return $('data').value"), "");
    await run("window.put = async (t) => { $('data').value = t; $('data').dispatchEvent(new Event('input')); await nap(3000); }");
    await size(1280, 900); await run("await put('LS1,Anna\\nBD1,Tom'); $('map').scrollIntoView()"); await shot("territory-wide.png"); await run("scrollTo(0,0)"); await shot("territory-top.png");
    const html = fs.readFileSync(path.join(root, "postcode-territory-map/index.html"), "utf8"); ok("script versions are fresh (run territory-page.mjs)", [...html.matchAll(/src="([^"]+\.js)\?v=([0-9a-f]{8})"/g)].map((m) => crypto.createHash("sha1").update(fs.readFileSync(path.join(root, m[1].startsWith("/") ? m[1] : "postcode-territory-map/" + m[1]), "utf8").replace(/\r/g, "")).digest("hex").slice(0, 8) === m[2]), [true, true, true, true]);
    ok("console errors", errs, []); console.log(`${n} checks, ${bad} failed`); if (bad) process.exitCode = 1;
} finally { ws?.close(); ch.kill(); srv.close(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
