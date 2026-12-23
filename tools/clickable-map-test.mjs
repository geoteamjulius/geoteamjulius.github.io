// node tools/clickable-map-test.mjs [output folder] – serves this folder itself and drives headless Chrome.
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http";
const root = path.resolve(import.meta.dirname, ".."), out = process.argv[2] || os.tmpdir(), prof = fs.mkdtempSync(path.join(os.tmpdir(), "cm-")), port = 9300 + Math.floor(Math.random() * 600);
const type = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
const srv = http.createServer((q, s) => { let p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (p.endsWith(path.sep)) p += "index.html"; if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": type[path.extname(p)] || "text/plain" }); s.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1");
await new Promise((r) => srv.once("listening", r)); const base = `http://127.0.0.1:${srv.address().port}/clickable-map/`;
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
    await send("Runtime.enable"); await send("Page.enable"); await size(1280, 900);
    await send("Page.navigate", { url: base }); for (let i = 0; i < 40; i++) { await sleep(250); if (await run("return !!document.querySelector('#preview path')") === true) break; }
    console.log("start", await run("return document.getElementById('status').textContent"));
    // Limits 1-3 on every map: render the code in a frame that may not run scripts, compare links and settings, and check that codes sit on their own region.
    console.log("maps", JSON.stringify(await run(`
      const res = { maps: 0, bad: [], longest: [], codes: {} };
      await Promise.all((await (await fetch('maps/index.json')).json()).map(async ({ key, count }) => {
        const map = await (await fetch('maps/' + key + '.json')).json(), cfg = { key, fill: '#d9dee5', linked: '#338ced', border: '#ffffff', newTab: true, codes: true, rows: {} };
        map.regions.forEach((r, i) => { if (i % 7 === 6) return; cfg.rows[r.id] = { url: '/r/' + encodeURIComponent(r.id) + '?a=1&b=2', text: i % 3 ? '' : 'T "' + r.name + '" & </title><script>top.hacked=1</' + 'script><img src=x onerror=top.hacked=1>', color: i % 5 ? '' : '#aa3311' }; });
        const code = EMBED.html(map, cfg), f = document.createElement('iframe'); f.sandbox = 'allow-same-origin'; f.style.width = '900px'; f.style.height = '900px';
        f.srcdoc = '<!DOCTYPE html><body>' + code; document.body.append(f); await new Promise((r) => (f.onload = r));
        const d = f.contentDocument, paths = [...d.querySelectorAll('path')], fail = (t) => res.bad.push(key + ': ' + t);
        if (paths.length !== count || paths.some((p) => { const b = p.getBBox(); return !(b.width > 0 && b.height > 0); })) fail('regions');
        for (const p of paths) { const want = cfg.rows[p.dataset.region]?.url, got = p.parentNode.getAttribute('href'); if ((want || null) !== got) fail('link ' + p.dataset.region); }
        if (d.querySelector('script,img,foreignObject') || d.querySelectorAll('style').length !== 1) fail('markup got through');
        const back = EMBED.read(code), flat = (c) => JSON.stringify([c.key, c.fill, c.linked, c.border, c.newTab, c.codes, map.regions.map((r) => c.rows[r.id] || null)]); if (flat(back) !== flat(cfg)) fail('settings');
        const ls = EMBED.labels(map); res.codes[key] = ls.length + '/' + count;
        for (const l of ls) { const p = paths.find((x) => x.dataset.region === l.id), q = d.querySelector('svg').createSVGPoint(); q.x = l.x; q.y = l.y; if (!p.isPointInFill(q)) fail('code outside ' + l.id); }
        const xml = new DOMParser().parseFromString(EMBED.svg(map, cfg), 'image/svg+xml'); if (xml.querySelector('parsererror')) fail('svg file is not valid XML');
        if (code.length > 50000) res.longest.push(key + ' ' + code.length); f.remove(); res.maps++;
      }));
      if (window.hacked) res.bad.push('script ran');
      return res;`)));
    console.log("page", JSON.stringify(await run(`
      const $ = (i) => document.getElementById(i), out = [];
      $('rows').value = 'State,Link,Text\\nTexas,/tx,"12 stores, 3 depots"\\nCA,https://example.com/ca\\nNY,/ny\\nAtlantis,/x\\nOhio,javascript:alert(1)'; $('useList').click(); out.push($('listResult').textContent, $('status').textContent);
      $('codes').click(); out.push($('codesNote').textContent, $('size').textContent);
      const code = $('code').value; $('map').value = 'de'; $('map').onchange(); await new Promise((r) => setTimeout(r, 600)); out.push($('status').textContent);
      $('old').value = code; $('useCode').click(); await new Promise((r) => setTimeout(r, 600)); out.push($('codeResult').textContent, $('map').value, $('code').value === code);
      $('old').value = '<p>x'; $('useCode').click(); out.push($('codeResult').textContent);
      document.querySelector('#preview path[data-region=FL]').dispatchEvent(new MouseEvent('click', { bubbles: true })); out.push(document.activeElement.getAttribute('aria-label'));
      // another map and back: nothing is lost; a refused link leaves the old row alone
      const go = async (k) => { $('map').value = k; $('map').onchange(); await new Promise((r) => setTimeout(r, 600)); return $('map').value + ' ' + $('status').textContent; };
      out.push(await go('fr'), await go('us'), $('code').value === code);
      $('rows').value = 'Texas,texas.html'; $('useList').click(); out.push($('listResult').textContent, $('code').value === code);
      return out;`), null, 1));
    await run("scrollTo(0,0)"); await shot("desktop.png");
    await send("Page.reload"); await sleep(1500); console.log("kept after reload", await run("return document.getElementById('status').textContent"));
    await size(375, 800); await sleep(300); console.log("375 px overflow", await run("return document.documentElement.scrollWidth - innerWidth")); await shot("phone.png"); await run("document.getElementById('list').scrollIntoView()"); await shot("phone2.png");
    await size(1280, 900); await send("Page.navigate", { url: base + "?map=fr" }); await sleep(1500); await run("document.getElementById('codes').click()"); await shot("france.png");
    console.log("console errors", errs.length, errs.slice(0, 3).join("\n"));
} finally { ws?.close(); ch.kill(); srv.close(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Chrome still closing */ } }
