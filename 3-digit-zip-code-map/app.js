"use strict";
(() => {
    const $ = (id) => document.getElementById(id);
    let m, data = null, timer;
    const mapWidth = () => Math.max(320, $("map").clientWidth);
    function options(px) { return { labels: $("labels").checked, fill: data && data.fill, legend: data ? data.legend : [], view: ZIP3.viewOf(m, $("state").value), px, title: `Map of 3-digit ZIP code areas, ${$("state").value ? m.st.find((r) => r.i === $("state").value).n : "United States"}${data ? ", colored by your list. The totals are in the table below." : ""}` }; }
    function draw() {
        $("map").innerHTML = ZIP3.svg(m, options(mapWidth())) + '<div id="tip" hidden></div>';
        const s = $("state").value;
        for (const tr of $("list").rows) { tr.hidden = Boolean(s) && tr.dataset.s.split(" ").indexOf(s) < 0; }
    }
    function read() {
        const text = $("data").value;
        const r = text.trim() ? ZIP3.read(m, text) : null;
        data = r && r.used ? { ...r, ...ZIP3.classes(r.sums) } : null;
        $("result").textContent = !r ? "" : `${ZIP3.show(r.used)} of ${ZIP3.show(r.rows)} rows are on the map, in ${Object.keys(r.sums).length} ${Object.keys(r.sums).length === 1 ? "area" : "areas"}. ${r.counted ? "Rows are counted, because there is no second column." : `Total: ${(data ? data.show : ZIP3.show)(r.total)}.`}${r.bad.length ? ` Left out: ${r.bad.length}.` : ""} ${r.note}`.trim();
        $("bad").replaceChildren(...(r ? r.bad.slice(0, 100) : []).map(([n, line, why]) => { const li = document.createElement("li"); li.textContent = `Line ${n}: ${line.slice(0, 60)} (${why})`; return li; }));
        $("save").hidden = !data;
        // The totals are also in the table, largest first, for keyboards, touch screens and screen readers.
        const rows = [...$("list").rows].sort((a, b) => (data ? (b.dataset.z in data.sums) - (a.dataset.z in data.sums) || (data.sums[b.dataset.z] || 0) - (data.sums[a.dataset.z] || 0) : 0) || a.dataset.z.localeCompare(b.dataset.z));
        for (const tr of rows) { tr.cells[4].textContent = data && tr.dataset.z in data.sums ? data.show(data.sums[tr.dataset.z]) : ""; }
        $("list").replaceChildren(...rows);
        $("listing").classList.toggle("sums", Boolean(data));
        draw();
    }
    const go = (href, name) => { const a = document.createElement("a"); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); };
    function file() { return ZIP3.svg(m, options(1200)); }
    function name() { return `zip3-map${$("state").value ? "-" + $("state").value.toLowerCase() : ""}`; }
    function svgFile() { const u = URL.createObjectURL(new Blob([file()], { type: "image/svg+xml" })); go(u, name() + ".svg"); setTimeout(() => URL.revokeObjectURL(u), 5000); }
    function pngFile() {
        const text = file(), box = /viewBox="([^"]+)"/.exec(text)[1].split(" ").map(Number), w = 2400, h = Math.round((w * box[3]) / box[2]), img = new Image();
        img.onload = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); go(c.toDataURL("image/png"), name() + ".png"); };
        img.onerror = () => { $("result").textContent = "This browser could not make the PNG. The SVG button still works."; };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text.replace("<svg ", `<svg width="${w}" height="${h}" `));
    }
    fetch("zip3.json").then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then((j) => {
        m = ZIP3.decode(j);
        const s = location.hash.slice(1).toUpperCase();
        if (m.st.some((r) => r.i === s)) { $("state").value = s; }
        $("tools").hidden = false; $("color").hidden = false;
        read();
        $("state").addEventListener("change", () => { history.replaceState(null, "", $("state").value ? "#" + $("state").value : location.pathname); draw(); });
        $("labels").addEventListener("change", draw);
        $("data").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(read, 250); });
        $("sample").addEventListener("click", () => { $("data").value = "ZIP code\tSales\n10001\t5400\n02139\t2100\n60601\t3900\n77002\t4700\n90012\t6100\n94103\t5200\n98101\t2800\n33101\t3300\n30303\t2600\n80202\t1900\n85004\t2300\n19103\t2500\n75201\t4100\n48226\t1200\n55401\t1500\n37203\t1700\n97204\t900\n84101\t800\n"; read(); });
        $("svg").addEventListener("click", svgFile); $("png").addEventListener("click", pngFile);
        let width = mapWidth(); window.addEventListener("resize", () => { if (mapWidth() !== width) { width = mapWidth(); clearTimeout(timer); timer = setTimeout(draw, 200); } });
        $("map").addEventListener("pointermove", (e) => {
            const id = e.target.getAttribute && e.target.getAttribute("data-z"), tip = $("tip"); if (!tip) { return; }
            if (!id) { tip.hidden = true; return; }
            const box = $("map").getBoundingClientRect(); tip.textContent = m.by[id].n + (data ? `: ${id in data.sums ? data.show(data.sums[id]) : "no data"}` : ""); tip.hidden = false;
            tip.style.left = Math.max(0, Math.min(e.clientX - box.left + 12, box.width - tip.offsetWidth - 4)) + "px"; tip.style.top = e.clientY - box.top + 14 + "px";
        });
        $("map").addEventListener("pointerleave", () => { if ($("tip")) { $("tip").hidden = true; } });
    }).catch(() => { $("result").textContent = ""; });
})();
