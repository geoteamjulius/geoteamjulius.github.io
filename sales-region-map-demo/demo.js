"use strict";
const $ = (id) => document.getElementById(id);
const DIV = ["#c22f30", "#ec8a8a", "#d2d2d2", "#84b9f3", "#1b64be"], NONE = "#f4f4f4", NEW = "#8a63b8";
const SEQ = { 1: ["#338ced"], 2: ["#84b9f3", "#1b64be"], 3: ["#9dc8f7", "#338ced", "#0f4a96"], 4: ["#cce3fd", "#84b9f3", "#1e6fce", "#0f4a96"], 5: ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"] };

/* Made-up orders. The generator has a fixed seed, so every visitor sees the same numbers. */
let seed = 20261223;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const PRODUCTS = [["Office chair", 189], ["Standing desk", 540], ["Desk lamp", 45], ["Filing cabinet", 260]];
const WEIGHTS = {
    us: "CA39 TX30 FL22 NY20 PA13 IL12 OH12 GA11 NC11 MI10 NJ9 VA9 WA8 AZ7 TN7 MA7 IN7 MO6 MD6 WI6 CO6 MN6 SC5 AL5 LA5 KY4 OR4 OK4 CT4 UT3 IA3 NV3 AR3 KS3 MS3 NM2 NE2 ID2 WV2 HI1 NH1 ME1 MT1 RI1 DE1",
    ca: "ON16 QC9 BC6 AB5 MB2 SK2 NS1 NB1 NL1",
    de: "NW18 BY13 BW11 NI8 HE6 SN4 RP4 BE4 SH3 BB3 ST2 TH2 HH2 MV2 SL1",
};
const ORDERS = [];
const pick = (list) => { let x = rnd() * list.reduce((a, b) => a + b[1], 0); for (const e of list) { if ((x -= e[1]) < 0) { return e[0]; } } return list[0][0]; };
const trend = {};
const add = (country, n) => {
    const list = (WEIGHTS[country] || "").split(" ").filter(Boolean).map((s) => (s.includes(":") ? [s.split(":")[0], +s.split(":")[1]] : [s.slice(0, 2), +s.slice(2)]));
    for (let i = 0; i < n; i++) {
        const state = list.length ? pick(list) : "", key = country + state;
        trend[key] ??= 0.3 + rnd() * 0.36; // share of the orders that fall in the earlier year
        const year = rnd() < trend[key] ? 2025 : 2026, p = PRODUCTS[Math.floor(rnd() * PRODUCTS.length)];
        const qty = 1 + Math.floor(rnd() * 8), day = new Date(Date.UTC(year, 0, 1 + Math.floor(rnd() * 334)));
        ORDERS.push({ country, state, year, day: day.toISOString().slice(0, 10), product: p[0], qty, net: qty * p[1], gross: Math.round(qty * p[1] * 108) / 100, orders: 1 });
    }
};
add("us", 1500); add("ca", 220); add("de", 260);
for (const [c, n] of [["mx", 60], ["gb", 90], ["fr", 70], ["es", 45], ["it", 50], ["nl", 40], ["au", 55], ["br", 38], ["jp", 30], ["in", 28], ["za", 14], ["se", 20], ["pl", 24]]) { add(c, n); }
/* Orders from the United Kingdom have the first half of a postcode, with the made-up size of the district. */
const DISTRICTS = "SW4:14 E14:12 N1:12 SE1:11 W1:10 NW1:9 EC1:7 WC2:5 B2:14 M1:14 LS1:11 G2:10 EH1:9 BS1:9 L1:8 S1:7 NE1:7 CF10:7 NG1:6 LE1:6 CV1:6 BN1:6 RG1:6 GU1:6 CR0:5 OX1:5 CB2:5 MK9:5 SO14:5 PO1:5 BT1:6 NR2:4 EX4:4 PL1:3 YO1:4 HU1:3 DE1:4 ST1:3 SA1:3 AB10:4 DD1:2 BA1:3 GL1:3 CM1:4 SG1:3 KT1:4 TW9:4 HA1:3 BR1:3 RM1:3 SK1:4 WA1:3 PR1:3 BD1:3 WV1:2 CT1:3 ME4:3 TN1:2 RH1:3 IP1:2 PE1:3 LN1:2 CA1:1 IV1:1".split(" ").map((s) => [s.split(":")[0], +s.split(":")[1]]);
add("gb", 480);
for (const o of ORDERS) { if (o.country === "gb") { o.zip = pick(DISTRICTS); } }
/* These maps came later. A generator of their own keeps the numbers of the other maps as they were. */
const LATER = [
    ["ie", 420, "D:30 CO:14 G:7 KE:7 LK:6 MH:6 WX:4 WW:4 TA:4 KY:4 DL:4 LH:4 WD:3 MO:3 KK:3 CE:3 WH:2 OY:2 CN:2 LS:2 SO:1 RN:1 CW:1"],
    ["nz", 400, "AUK:34 WGN:14 CAN:15 WKO:11 BOP:8 OTA:6 MWT:5 HKB:4 TKI:3 NTL:3 STL:2 NSN:2 TAS:1 MBH:1"],
    ["se", 440, "AB:24 O:18 M:14 E:5 F:4 C:4 D:3 T:3 X:3 U:3 W:3 N:3 Y:3 BD:3 AC:3 S:3 H:2 G:2 K:2 Z:1"],
    ["fi", 380, "18:32 11:10 19:9 14:8 08:5 15:5 16:4 17:4 03:4 12:4 09:3 10:3 06:3 13:3 04:3 02:2 07:1 05:1"],
];
for (let i = ORDERS.length; i--;) { if (ORDERS[i].country === "se") { ORDERS.splice(i, 1); } }
seed = 20261228;
for (const [c, n, w] of LATER) { WEIGHTS[c] = w; add(c, n); }
/* France by department, from the first two digits of a made-up postcode. Again with a generator of its own. */
for (let i = ORDERS.length; i--;) { if (ORDERS[i].country === "fr") { ORDERS.splice(i, 1); } }
seed = 20261229;
WEIGHTS.fr = "75:46 92:30 93:14 94:14 69:26 13:22 59:26 33:20 31:18 44:18 78:14 77:12 91:12 95:11 62:11 34:12 67:14 06:12 38:12 76:11 35:13 83:9 57:9 29:9 60:7 42:8 74:9 68:8 54:7 30:7 56:7 45:7 64:7 14:7 49:8 85:7 63:7 51:6 84:6 17:6 01:6 37:6 80:5 22:5 27:5 21:6 71:5 02:4 26:5 73:5 25:5 72:5 66:4 28:4 86:4 40:4 24:3 10:3 88:3 79:4 87:4 50:4 81:3 11:3 16:3 03:3 41:3 89:3 18:3 53:3 47:3 07:3 61:2 39:2 08:2 82:2 65:2 12:3 19:2 70:2 43:2 2A:2 2B:2 58:2 52:1 55:1 36:2 05:1 04:1 46:1 32:1 09:1 90:1 15:1 23:1 48:1";
add("fr", 900);
let frSeed = 20261230;
const frRnd = () => { frSeed = (frSeed * 1103515245 + 12345) % 2147483648; return frSeed / 2147483648; };
for (const o of ORDERS) { if (o.country === "fr") { const n = Math.floor(frRnd() * 10); o.zip = o.state === "2A" ? "20" + (n % 2) + "00" : o.state === "2B" ? "20" + (n % 2 ? 2 : 6) + "00" : o.state + (o.state === "75" ? "0" + String(1 + Math.floor(frRnd() * 20)).padStart(2, "0") : n + "00"); } }
/* Belgium, Norway and Estonia came last, with a generator of their own. */
seed = 20261231;
for (const [c, n, w] of [
    ["be", 460, "VAN:26 VOV:19 VBR:16 VWV:16 BRU:14 WHT:11 WLG:11 VLI:10 WBR:6 WNA:5 WLX:3"],
    ["no", 400, "30:26 03:22 46:15 50:12 11:12 34:8 38:9 42:7 15:6 18:5 54:4"],
    ["ee", 340, "37:40 78:14 44:8 67:8 59:5 84:4 70:3 82:3 86:3 74:3 49:3 51:3 65:2 57:2 39:1"],
]) { WEIGHTS[c] = w; add(c, n); }
ORDERS.sort((a, b) => (a.day < b.day ? 1 : -1)).forEach((o, i) => { o.name = "S" + String(ORDERS.length - i).padStart(5, "0"); });

/* Every US order also gets a made-up ZIP code in its state, once the ZIP map is opened. A generator of its own keeps the other numbers as they were. */
let zipSeed = 20261224;
const zipRnd = () => { zipSeed = (zipSeed * 1103515245 + 12345) % 2147483648; return zipSeed / 2147483648; };
function addZips(m) {
    const areas = {};
    for (const r of m.f) { (areas[r.s] ||= []).push(r.i); }
    for (const s in areas) { areas[s] = areas[s].map((i) => [zipRnd(), i]).sort((a, b) => a[0] - b[0]).map((e) => e[1]); }
    for (const o of ORDERS) {
        if (o.country !== "us") { continue; }
        const list = areas[o.state]; // some areas buy more than others
        o.zip = list[Math.floor(list.length * zipRnd() ** 1.6)] + String(1 + Math.floor(zipRnd() * 60)).padStart(2, "0");
    }
}

/* On the map of one country the made-up seller is based there: its own currency, and only every 40th order from abroad. */
const HOME = { gbzip: ["gb", "GBP", 1], fr: ["fr", "EUR", 1], de: ["de", "EUR", 1], be: ["be", "EUR", 1], fi: ["fi", "EUR", 1], ee: ["ee", "EUR", 1], ie: ["ie", "EUR", 1], se: ["se", "SEK", 10], no: ["no", "NOK", 10], nz: ["nz", "NZD", 1] };
const money = (v, short) => {
    const [, currency, rate] = HOME[$("map").value] || ["us", "USD", 1], style = { style: "currency", currency, currencyDisplay: "narrowSymbol" };
    if (currency === "SEK" || currency === "NOK") { style.currencyDisplay = "code"; } // both are "kr"
    v *= rate;
    return short && v >= 1000 ? Math.round(v / 1000).toLocaleString("en-US", { ...style, maximumFractionDigits: 0 }) + "k" : v.toLocaleString("en-US", style);
};
const MEASURE = { net: 1, gross: 1, orders: 0, qty: 0 };
const fmt = (v, short) => {
    const m = $("measure").value;
    if (!MEASURE[m]) { return v.toLocaleString("en-US"); }
    return money(v, short);
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function decode(m) {
    if (m.h > 900) { // tall countries are drawn smaller in the same frame
        const k = 900 / m.h;
        m.s = m.s.map((v) => v * k);
        m.t = [m.t[0] * k + (m.w * (1 - k)) / 2, m.t[1] * k];
        m.h = 900;
    }
    const arcs = m.arcs.map((a) => { let x = 0, y = 0; const step = (dx, dy) => { x += dx; y += dy; return [Math.round((x * m.s[0] + m.t[0]) * 10) / 10, Math.round((y * m.s[1] + m.t[1]) * 10) / 10]; }; if (a[0].length) { return a.map((d) => step(d[0], d[1])); } const pts = []; for (let i = 0; i < a.length; i += 2) { pts.push(step(a[i], a[i + 1])); } return pts; });
    for (const r of m.f.concat(m.st || [])) {
        let best = -1;
        r.d = "";
        for (const poly of r.p) {
            poly.forEach((ring, ri) => {
                let pts = [];
                for (const i of ring) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; pts = pts.concat(pts.length ? a.slice(1) : a); }
                r.d += "M" + pts.join("L") + "Z";
                if (ri) { return; }
                let A = 0, cx = 0, cy = 0;
                for (let i = 0; i < pts.length - 1; i++) { const q = pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]; A += q; cx += (pts[i][0] + pts[i + 1][0]) * q; cy += (pts[i][1] + pts[i + 1][1]) * q; }
                if (A && Math.abs(A) > best) { best = Math.abs(A); const xs = pts.map((p) => p[0]); r.c = [cx / (3 * A), cy / (3 * A)]; r.box = [Math.max(...xs) - Math.min(...xs), best / 2]; }
            });
        }
    }
    m.by = Object.fromEntries(m.f.map((r) => [r.i, r]));
    m.outline = (m.st || []).map((r) => r.d).join("");
    if (m.key === "uszip") { addZips(m); }
    return m;
}
const cache = {};
const load = (key) => (cache[key] ||= fetch(key + ".json").then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(decode).catch((e) => { delete cache[key]; throw e; }));

function change(v, p) {
    if (!p) { return { col: v ? NEW : NONE, text: v ? "new" : "" }; }
    const c = (v - p) / p, n = Math.round(Math.abs(c) * 100);
    return { col: DIV[c < -0.2 ? 0 : c < -0.05 ? 1 : c <= 0.05 ? 2 : c <= 0.2 ? 3 : 4], text: (n ? (c > 0 ? "+" : "\u2212") : "") + n + "%" };
}
const dark = (hex) => { const c = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.2; };

let view = null;
const idOf = (m, o) => (m.key === "uszip" ? (o.country === "us" && o.zip ? o.zip.slice(0, 3) : null) : m.key === "gbzip" ? (o.country === "gb" ? /^[A-Z]+/.exec(o.zip)[0] : null) : m.key === "world" ? o.country.toUpperCase() : o.country === m.key ? (m.by[o.state] ? o.state : m.key.toUpperCase() + "-" + o.state) : null);

async function draw() {
    const key = $("map").value;
    let m;
    try { m = await load(key); } catch { $("side").textContent = "The map could not be loaded. Reload the page to try again."; return; }
    if ($("map").value !== key) { return; }
    const k = $("measure").value, year = $("compare").checked, product = $("product").value, out = {}, left = {}, home = HOME[key]?.[0];
    let total = 0, shown = 0, past = 0;
    for (const [i, o] of ORDERS.entries()) {
        if (home && o.country !== home && i % 40) { continue; }
        if (product && o.product !== product) { continue; }
        const now = o.year === 2026, id = idOf(m, o), hit = id && m.by[id];
        if (now) { total += o[k]; }
        if (!hit) { const e = (left[o.country] ||= [0, 0]); e[now ? 0 : 1] += o[k]; continue; }
        const e = (out[id] ||= { v: 0, p: 0, rows: [] });
        if (now) { e.v += o[k]; shown += o[k]; e.rows.push(o); } else { e.p += o[k]; past += o[k]; }
    }
    if (!year) { for (const id in out) { if (!out[id].v) { delete out[id]; } } }
    const ids = Object.keys(out), legend = [];
    if (year) {
        for (const id of ids) { Object.assign(out[id], change(out[id].v, out[id].p)); }
        ["Down over 20%", "Down 5 to 20%", "Within 5%", "Up 5 to 20%", "Up over 20%"].forEach((t, i) => legend.push([DIV[i], t]));
        legend.push([NEW, "New"]);
    } else {
        const v = ids.map((id) => out[id].v).sort((a, b) => a - b), n = Math.min(5, new Set(v).size);
        let b = [];
        for (let i = 1; i < n; i++) { b.push(v[Math.floor((v.length * i) / n)]); }
        const up = v.find((x) => x > v[0]); // many regions with the same lowest value: the next value starts the second step
        b = b.map((x) => (x > v[0] ? x : up)).filter((x, i, a) => !i || x > a[i - 1]);
        const col = SEQ[b.length + 1];
        for (const id of ids) { let i = 0; while (i < b.length && out[id].v >= b[i]) { i++; } out[id].col = col[i]; out[id].text = ""; }
        col.forEach((c, i) => legend.push([c, !b.length ? fmt(v[0] || 0, true) : !i ? "Under " + fmt(b[0], true) : i === b.length ? fmt(b[i - 1], true) + " or more" : fmt(b[i - 1], true) + " to " + fmt(b[i], true)]));
    }
    if (m.f.length > ids.length) { legend.push([NONE, "No sales"]); }
    view = { m, out, year };
    const u = Math.max(1, Math.min(2.2, (m.w * 0.8) / ($("stage").clientWidth || m.w))); // on a phone the map is small, so its labels are drawn larger and fewer fit
    const paths = m.f.slice().sort((a, b) => !!out[a.i] - !!out[b.i]).map((r) => { const o = out[r.i]; return `<path d="${r.d}" data-r="${esc(r.i)}" fill="${o ? o.col : NONE}" stroke="${o ? "#ffffff" : "#c4c4c4"}"${o ? ' class="hit"' : ""}/>`; }).join("");
    const texts = !$("labels").checked ? "" : m.f.filter((r) => out[r.i] && r.c).map((r) => {
        const o = out[r.i], l = [m.key === "us" || m.outline ? r.i : r.n, year ? o.text : fmt(o.v, true)], w = Math.max(...l.map((s) => s.length)) * 6.6 * u;
        return r.box[0] > w && r.box[1] > w * u * (m.outline ? 60 : 26) ? `<text fill="${dark(o.col) ? "#fff" : "#191919"}" stroke="${o.col}" stroke-width="${2.5 * u}" stroke-linejoin="round" paint-order="stroke"><tspan x="${r.c[0]}" y="${r.c[1] - 2 * u}">${esc(l[0])}</tspan><tspan x="${r.c[0]}" y="${r.c[1] + 11 * u}">${esc(l[1])}</tspan></text>` : "";
    }).join("");
    $("legend").innerHTML = legend.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join("");
    $("stage").querySelector("svg")?.remove();
    $("stage").insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 ${m.w} ${m.h}" role="img" aria-label="${esc(m.title)}" font-family="Arial, sans-serif">${m.outline && m.key !== "gbzip" ? `<path d="${m.outline}" fill="${NONE}"/>` : ""}<g stroke-width="${m.outline ? 0.3 : 0.8}" stroke-linejoin="round">${paths}</g>${m.outline ? `<path d="${m.outline}" fill="none" stroke="#5f6368" stroke-width="0.7" stroke-linejoin="round" pointer-events="none"/>` : ""}<g font-size="${11 * u}" text-anchor="middle" pointer-events="none">${texts}</g></svg>`);
    const top = ids.sort((a, b) => out[b].v - out[a].v).map((id) => `<tr><td><button class="r" data-r="${esc(id)}">${esc(m.by[id].n)}</button></td><td class="n">${fmt(out[id].v)}</td>${year ? `<td class="n muted">${out[id].text}</td>` : ""}</tr>`).join("");
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    const rest = Object.entries(left).filter(([, e]) => e[0] || (year && e[1])).sort((a, b) => b[1][0] - a[1][0]).map(([c, [v, p]]) => `<tr><td>Other country: ${esc(names.of(c.toUpperCase()))}</td><td class="n">${fmt(v)}${year ? `<div class="muted">A year earlier: ${fmt(p)}</div>` : ""}</td></tr>`).join("");
    $("side").innerHTML = `<b>${fmt(shown)}</b> on the map<div class="muted">of ${fmt(total)} in 2026</div>${year ? `<div class="muted">A year earlier on the map: ${fmt(past)} (${change(shown, past).text})</div>` : ""}<table>${top}</table>${rest ? `<p style="margin:16px 0 0"><b>Not on the map</b></p><table>${rest}</table>` : ""}`;
    $("lines").hidden = true;
    $("tip").hidden = true;
}

function openRegion(id) {
    const o = view && view.out[id];
    if (!o) { return; }
    const rows = o.rows, max = 12;
    $("lines").innerHTML = `<h2>${esc(view.m.by[id].n)}: ${rows.length} order${rows.length === 1 ? "" : "s"} in 2026</h2>${rows.length > max ? `<div class="muted">The latest ${max} are shown.</div>` : ""}<table><tr><th>Order</th><th>Date</th>${view.m.outline ? `<th>${view.m.key === "uszip" ? "ZIP" : "Postcode"}</th>` : ""}<th>Product</th><th class="n">Quantity</th><th class="n">Untaxed Total</th></tr>${rows.slice(0, max).map((r) => `<tr><td>${r.name}</td><td>${r.day}</td>${view.m.outline ? `<td>${r.zip}</td>` : ""}<td>${esc(r.product)}</td><td class="n">${r.qty}</td><td class="n">${money(r.net)}</td></tr>`).join("")}</table>`;
    $("lines").hidden = false;
    $("lines").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

PRODUCTS.forEach(([n]) => $("product").add(new Option("Product: " + n, n)));
for (const id of ["map", "measure", "product", "labels", "compare"]) { $(id).addEventListener("change", draw); }
document.addEventListener("click", (ev) => { const id = ev.target.getAttribute?.("data-r"); if (id) { openRegion(id); } });
$("stage").addEventListener("mousemove", (ev) => {
    const id = ev.target.getAttribute("data-r"), tip = $("tip");
    if (!id || !view) { tip.hidden = true; return; }
    const o = view.out[id], box = $("stage").getBoundingClientRect();
    tip.innerHTML = `<b>${esc(view.m.by[id].n)}</b><br>${o ? fmt(o.v) : "No sales"}${o && view.year ? `<br>A year earlier: ${fmt(o.p)} (${o.text})` : ""}`;
    tip.hidden = false;
    tip.style.left = Math.min(ev.clientX - box.left + 12, box.width - tip.offsetWidth - 4) + "px";
    tip.style.top = ev.clientY - box.top + 12 + "px";
});
$("stage").addEventListener("mouseleave", () => { $("tip").hidden = true; });
if ([...$("map").options].some((o) => "#" + o.value === location.hash)) { $("map").value = location.hash.slice(1); } // a link can open one map
draw();
