"use strict";
(() => {
    const $ = (id) => document.getElementById(id), KEY = "clickable-map", NS = "http://www.w3.org/2000/svg";
    const DEFAULTS = { fill: "#d9dee5", linked: "#338ced", border: "#ffffff", newTab: false, codes: false };
    let map, cfg = { key: "us", ...DEFAULTS, rows: {} }, all = {}, turn = 0, keys = []; // all: the links of every map, so that a look at another map loses nothing
    const cache = {};
    const say = (t) => { $("status").textContent = t; };
    const load = (key) => (cache[key] ||= fetch(`maps/${key}.json`).then((r) => { if (!r.ok) { throw new Error(`The map could not be loaded (${r.status}). Try again.`); } return r.json(); }).catch((e) => { delete cache[key]; throw e; }));
    const rowOf = (id) => cfg.rows[id] || { url: "", text: "", color: "" };
    const save = () => { all[cfg.key] = cfg.rows; if (!Object.keys(cfg.rows).length) { delete all[cfg.key]; } try { localStorage.setItem(KEY, JSON.stringify({ ...cfg, all })); } catch { /* private window: nothing is kept */ } };

    function change(id, part) {
        const r = { ...rowOf(id), ...part };
        if (r.url || r.text || r.color) { cfg.rows[id] = r; } else { delete cfg.rows[id]; }
        preview();
    }
    function preview() {
        const draw = (n) => {
            const e = document.createElementNS(NS, n.tag === "a" ? "g" : n.tag); // here a click selects the region instead of following the link
            for (const [k, v] of Object.entries(n.attrs)) { if (!["xmlns", "href", "target", "rel"].includes(k)) { e.setAttribute(k, v); } }
            if (n.text !== undefined) { e.textContent = n.text; }
            n.kids.forEach((k) => e.append(draw(k)));
            return e;
        };
        $("preview").replaceChildren(draw(EMBED.tree(map, cfg)));
        const n = Object.values(cfg.rows).filter((r) => r.url).length, code = EMBED.html(map, cfg);
        $("code").value = code;
        $("size").textContent = `${code.length.toLocaleString("en-US")} characters.${code.length > 50000 ? " Too long for a Webflow Code Embed, which takes 50,000." : ""}`;
        const left = map.regions.length - EMBED.labels(map).length;
        $("codesNote").textContent = cfg.codes && left ? `${left} ${left === 1 ? "region is" : "regions are"} too small for a code.` : "";
        say(`${n} of ${map.regions.length} regions have a link.`); save();
    }
    function list() {
        const q = RM.norm($("search").value);
        $("list").replaceChildren(...map.regions.filter((r) => !q || RM.norm(r.name).includes(q) || RM.norm(r.id) === q).sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
            const row = document.createElement("div"), v = rowOf(r.id), make = (label) => { const i = document.createElement("input"); i.setAttribute("aria-label", `${label} ${r.name}`); return i; };
            row.className = "row"; row.dataset.id = r.id; row.setAttribute("role", "listitem");
            const color = make("Color of"); color.type = "color"; color.value = v.color || (v.url ? cfg.linked : cfg.fill); color.oninput = () => change(r.id, { color: color.value });
            const name = document.createElement("span"); name.textContent = r.name; name.title = r.name;
            const url = make("Link for"); url.value = v.url; url.placeholder = "Link";
            url.onchange = () => {
                const u = RM.cleanUrl(url.value); url.classList.toggle("bad", u === null);
                if (u === null) { say(`"${url.value}" is not a usable link. Use a full address, or one that starts with / or #.`); return; }
                url.value = u; change(r.id, { url: u }); if (!rowOf(r.id).color) { color.value = u ? cfg.linked : cfg.fill; }
            };
            const text = make("Hover text for"); text.value = v.text; text.placeholder = "Hover text"; text.onchange = () => change(r.id, { text: text.value.trim() });
            row.append(color, name, url, text);
            return row;
        }));
    }
    function render() {
        $("map").value = cfg.key; for (const k of ["fill", "linked", "border"]) { $(k).value = cfg[k]; }
        $("newTab").checked = cfg.newTab; $("codes").checked = cfg.codes; list(); preview();
    }
    async function open(next) {
        const mine = ++turn;
        try { const data = await load(next.key); if (mine !== turn) { return false; } map = data; cfg = next; $("search").value = ""; render(); return true; } catch (e) { if (map) { $("map").value = cfg.key; } say(e.message); return false; }
    }
    $("map").onchange = () => open({ ...cfg, key: $("map").value, rows: all[$("map").value] || {} });
    for (const k of ["fill", "linked", "border"]) { $(k).oninput = () => { cfg[k] = $(k).value; preview(); }; $(k).onchange = list; }
    for (const k of ["newTab", "codes"]) { $(k).onchange = () => { cfg[k] = $(k).checked; preview(); }; }
    $("search").oninput = list;
    $("preview").onclick = (e) => {
        const id = e.target.getAttribute("data-region"); if (!id) { return; }
        $("search").value = ""; list();
        const row = [...$("list").children].find((r) => r.dataset.id === id); if (!row) { return; }
        row.classList.add("on"); $("list").scrollTop = row.offsetTop - $("list").offsetTop - 60; row.querySelectorAll("input")[1].focus({ preventScroll: innerWidth > 800 });
    };
    $("useList").onclick = () => {
        const { rows, problems } = RM.importRows(map, $("rows").value), n = Object.keys(rows).length;
        if (n) { Object.assign(cfg.rows, rows); render(); }
        $("listResult").textContent = [`${n} region${n === 1 ? "" : "s"} filled in.`, ...problems].join("\n");
    };
    $("useCode").onclick = async () => {
        const next = EMBED.read($("old").value);
        if (!next || !keys.includes(next.key)) { $("codeResult").textContent = "This is not map code from this page. Paste all of it, from <style> to </svg>."; return; }
        if (await open(next)) { $("codeResult").textContent = "The map is open for editing."; }
    };
    $("reset").onclick = () => { if (confirm("Clear all links, texts and colors of this map?")) { cfg = { key: cfg.key, ...DEFAULTS, rows: {} }; render(); } };
    $("copy").onclick = async () => {
        try { await navigator.clipboard.writeText($("code").value); $("copied").textContent = "Copied."; } catch { $("code").select(); $("copied").textContent = "Press Ctrl+C (or Cmd+C) to copy."; }
    };
    $("download").onclick = () => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([EMBED.svg(map, cfg)], { type: "image/svg+xml" })); a.download = `map-${cfg.key}.svg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    (async () => {
        try {
            const index = await (await fetch("maps/index.json")).json(); keys = index.map((m) => m.key);
            $("map").replaceChildren(...index.map((m) => new Option(m.title, m.key)));
            let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* start fresh */ }
            const wanted = new URLSearchParams(location.search).get("map");
            if (kept && keys.includes(kept.key) && kept.rows) { all = { ...kept.all, [kept.key]: kept.rows }; delete kept.all; cfg = { ...cfg, ...kept }; }
            if (keys.includes(wanted)) { cfg.key = wanted; cfg.rows = all[wanted] || {}; }
            await open(cfg);
        } catch (e) { say(`The page could not start. ${e.message}`); }
    })();
})();
