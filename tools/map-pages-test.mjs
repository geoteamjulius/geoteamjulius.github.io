// node tools/map-pages-test.mjs [output folder] – every page of /maps/: numbers agree with the map data, files open, links lead somewhere, fits 375 px without JavaScript.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http";
const root = path.resolve(import.meta.dirname, ".."), out = process.argv[2] || os.tmpdir(), prof = fs.mkdtempSync(path.join(os.tmpdir(), "mt-")), port = 9300 + Math.floor(Math.random() * 600), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const type = { ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".csv": "text/csv", ".json": "application/json" }, at = (u) => { const p = path.join(root, decodeURIComponent(u.split(/[?#]/)[0])); return u.split(/[?#]/)[0].endsWith("/") ? path.join(p, "index.html") : p; };
const srv = http.createServer((q, s) => { const p = at(q.url); if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": `${type[path.extname(p)] || "text/plain"};charset=utf-8` }); s.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`;
const ch = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const sleep = (t) => new Promise((r) => setTimeout(r, t)), wait = {}, bad = []; let ws, id = 0, loaded;
try {
    let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ } }
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait[d.id]?.(d.result || d); else if (d.method === "Page.loadEventFired") loaded?.(); };
    const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const run = async (e) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? { error: JSON.stringify(r.exceptionDetails).slice(0, 300) } : r.result?.value; };
    const go = async (u, width, height) => { await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }); const p = new Promise((r) => (loaded = r)); await send("Page.navigate", { url: base + u }); await p; };
    await send("Page.enable"); await send("Emulation.setScriptExecutionDisabled", { value: true });
    const index = JSON.parse(read("clickable-map/maps/index.json")), hub = [...read("maps/index.html").matchAll(/href="(\/maps\/[^"]+\/)"/g)].map((m) => m[1]), key = {};
    for (const u of hub) key[read(`${u}index.html`).match(/\?map=(\w+)"/)[1]] = u;
    if (hub.length !== index.length || index.some((m) => !key[m.key])) bad.push("hub does not list every map");
    const titles = new Set(), links = new Set();
    for (const { key: k } of index) {
        const u = key[k], data = JSON.parse(read(`clickable-map/maps/${k}.json`)).regions, fail = (s) => bad.push(`${u} ${s}`); await go(u, 375, 800);
        const r = await run(`const q=(s)=>[...document.querySelectorAll(s)];return{title:document.title,over:document.documentElement.scrollWidth-innerWidth,rows:q('tbody tr').map(r=>[r.cells[0].textContent,r.cells[1].textContent]),paths:q('figure path').map(p=>[p.id,p.querySelector('title').textContent,p.getBBox().width>0]),links:q('a[href]').map(a=>a.getAttribute('href'))}`);
        if (r.error) { fail(r.error); continue; }
        const names = (a) => JSON.stringify(a.map(String).sort()), want = names(data.map((d) => d.name)); titles.add(r.title); if (r.title.length > 70) fail(`title ${r.title.length} characters`);
        if (r.over > 0) fail(`overflows by ${r.over}`); if (names(r.rows.map((x) => x[1])) !== want) fail("list"); if (names(r.paths.map((x) => x[1])) !== want || r.paths.some((x) => !x[2])) fail("map");
        const codes = (a) => names(a.map((c) => c.replace(/^US-/, ""))); if (new Set(r.rows.map((x) => x[0])).size !== data.length || codes(r.rows.map((x) => x[0])) !== codes(r.paths.map((x) => x[0]))) fail("codes");
        const ld = JSON.parse(read(`${u}index.html`).match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])["@graph"], urls = [...ld[0].distribution.map((d) => d.contentUrl), ...ld.slice(1).map((d) => d.contentUrl)];
        if (ld[0].description.length < 50 || ld[0].description.length > 5000 || /undefined/.test(JSON.stringify(ld)) || urls.length !== 7 || urls.some((l) => !l.startsWith(`https://geoteamjulius.github.io${u}`) || !fs.existsSync(at(new URL(l).pathname)))) fail("structured data");
        const files = r.links.filter((l) => /\.(svg|png|csv)$/.test(l)); if (files.length !== 5) fail("files"); r.links.filter((l) => !l.includes(":")).forEach((l) => links.add(l.startsWith("/") ? l : u + l));
        for (const f of files) {
            const p = at(u + f), text = f.endsWith("png") ? "" : fs.readFileSync(p, "utf8");
            if (f.endsWith("csv")) { const lines = text.replace(/^\ufeff/, "").trim().split("\r\n").slice(1); if (lines.length !== data.length || codes(lines.map((l) => l.split(",")[0])) !== codes(r.rows.map((x) => x[0]))) fail("csv"); }
            if (f.endsWith("svg")) { const x = await run(`const d=new DOMParser().parseFromString(${JSON.stringify(text)},'image/svg+xml');return{bad:!!d.querySelector('parsererror'),ids:[...d.querySelectorAll('path')].map(p=>p.id)}`); if (x.error || x.bad || codes(x.ids) !== codes(r.paths.map((y) => y[0]))) fail(f); }
            if (f.endsWith("png")) { const b = fs.readFileSync(p), m = JSON.parse(read(`clickable-map/maps/${k}.json`)); if (b.readUInt32BE(16) !== m.w * 2 || b.readUInt32BE(20) !== m.h * 2) fail(`${f} size`); }
        }
    }
    if (titles.size !== index.length) bad.push("titles repeat"); const map = read("sitemap.xml"); for (const u of ["/maps/", ...hub]) if (!map.includes(`io${u}<`) && !map.includes(`${u}</loc>`)) bad.push(`sitemap ${u}`);
    for (const l of links) if (!fs.existsSync(at(l)) && !["/region-map/"].includes(l)) bad.push(`dead link ${l}`);
    const inbound = Object.fromEntries(hub.map((u) => [u, 0])); for (const u of hub) { const h = read(`${u}index.html`), more = [...h.matchAll(/href="(\/maps\/[^"]+\/)"/g)].map((m) => m[1]); if (h.includes("<!--MORE") || more.includes(u) || more.length < 6 || new Set(more).size !== more.length) bad.push(`${u} more maps`); more.forEach((l) => inbound[l]++); }
    for (const [u, c] of Object.entries(inbound)) if (!c) bad.push(`${u} no other map links here`);
    const shot = async (n, u, w, h) => { await go(u, w, h); fs.writeFileSync(path.join(out, n), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); };
    await shot("maps-de.png", key.de, 1200, 1500); await shot("maps-phone.png", key.us, 375, 1200); await shot("maps-hub.png", "/maps/", 1200, 900);
    console.log(`pages ${index.length}, links ${links.size}, problems ${bad.length}\n${bad.join("\n")}`);
} finally { ws?.close(); ch.kill(); srv.close(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
process.exitCode = bad.length ? 1 : 0;
