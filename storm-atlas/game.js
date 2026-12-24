(() => {
"use strict";
const $ = (i) => document.getElementById(i), NS = "http://www.w3.org/2000/svg", M = window.MAPS, L = window.LEVELS, S = window.Storm;
const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p && p.append(e); return e; };
const BOLT = "M2.2-10-5.500 1.500h4.200L-2.800 10 6.500-2.800H1.900z", nameOf = (k) => M[k].t.split(" – ")[0];
let save = { done: {}, mute: false, daily: "" }; try { save = { ...save, ...JSON.parse(localStorage.stormAtlas || "{}") }; } catch {}
const keep = () => { try { localStorage.stormAtlas = JSON.stringify(save); } catch {} };
// ---- garsas
let ac; const tone = (f, d = 0.09, type = "sine", v = 0.12, at = 0) => { if (save.mute) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch {} };
const sfx = { open: () => tone(520, 0.07), mark: () => tone(300, 0.08, "triangle"), hit: () => { tone(110, 0.5, "sawtooth", 0.14); tone(70, 0.7, "square", 0.08, 0.05); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, "triangle", 0.14, i * 0.11)) };
const spk = () => { $("snd").innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${save.mute ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12"/>'}</svg>`; $("snd").setAttribute("aria-pressed", save.mute); $("snd").setAttribute("aria-label", save.mute ? "Sound is off" : "Sound is on"); };
// ---- žaidimas
let G = null, view = null, sayT = 0, mode = false;
const say = (t, ms = 0) => { clearTimeout(sayT); $("say").textContent = t; if (ms) sayT = setTimeout(() => ($("say").textContent = ""), ms); };
function start(key, st, storms, meta) {
  const m = M[key], nb = m.r.map((r) => r[5]), [, , W, H] = m.v.split(" ").map(Number);
  G = { key, m, nb, storms: new Set(storms), open: new Map(), marks: new Set(), hits: new Set(), lives: 3, hints: 0, over: false, start: st, raw: storms, meta, W, H, moved: false };
  mode = false; $("flag").setAttribute("aria-pressed", false); $("end").classList.remove("on"); $("menu").classList.remove("on"); $("app").hidden = false;
  const svg = $("map"); svg.textContent = ""; G.g = el("g", {}, svg); m.b.forEach((d) => el("path", { d, class: "bg" }, G.g));
  G.p = m.r.map((r, i) => el("path", { d: r[1], class: "r", tabindex: 0, role: "button", "data-i": i }, G.g)); G.t = el("g", {}, G.g);
  view = { k: 1, x: 0, y: 0 }; $("title").textContent = meta.title; S.spread(nb, G.storms, G.open, st); draw(); fit();
  say(meta.n === 0 ? "Tap a region to look there. A 1 means one neighbour hides a storm." : meta.n === 1 ? "Sure where a storm is? Turn on Mark storms, or hold a region." : "", 0);
}
function fit() {
  if (!G) return; const q = $("stage").getBoundingClientRect(), e = $("end"), b = { width: q.width, height: q.height - (e.classList.contains("on") ? Math.min(q.height * 0.5, e.offsetHeight) : 0) }, pad = 8, s = Math.min((b.width - pad * 2) / G.W, (b.height - pad * 2) / G.H);
  G.s = s; const k = s * view.k, mx = Math.max(0, (G.W * k - b.width) / 2 + 40 * (view.k > 1)), my = Math.max(0, (G.H * k - b.height) / 2 + 40 * (view.k > 1));
  view.x = Math.max(-mx, Math.min(mx, view.x)); view.y = Math.max(-my, Math.min(my, view.y));
  G.g.setAttribute("transform", `translate(${b.width / 2 + view.x - (G.W * k) / 2} ${b.height / 2 + view.y - (G.H * k) / 2}) scale(${k})`);
  G.t.querySelectorAll("[data-r]").forEach((e) => { const r = +e.dataset.r * k, px = Math.max(11, Math.min(30, r * 1.25)) / k; if (e.tagName === "text") e.setAttribute("font-size", px); else e.setAttribute("transform", `translate(${e.dataset.x} ${e.dataset.y}) scale(${px / 20})`); });
}
function draw() {
  G.t.textContent = "";
  G.m.r.forEach((r, i) => {
    const o = G.open.has(i), h = G.hits.has(i), mk = G.marks.has(i), k = G.open.get(i), show = mk || h || (G.over && G.storms.has(i));
    G.p[i].setAttribute("class", "r" + (o ? (k ? " o" : " o z") : h ? " h" : show ? " m" : ""));
    G.p[i].setAttribute("aria-label", `${r[0]}: ${o ? `${k} storm${k === 1 ? "" : "s"} next door` : h ? "storm" : mk ? "marked as storm" : "not checked"}`);
    if (o && k) { const t = el("text", { x: r[2], y: r[3], class: "n" + Math.min(9, k), "data-r": r[4] }, G.t); t.textContent = k; }
    if (show) el("path", { d: BOLT, class: "bolt", "data-x": r[2], "data-y": r[3], "data-r": r[4] }, G.t);
  });
  $("left").innerHTML = `<svg viewBox="-11 -11 22 22"><path d="${BOLT}" fill="#ffc94d"/></svg>${G.storms.size - G.marks.size - G.hits.size}`;
  $("hearts").innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" fill="${i < G.lives ? "#ff7d66" : "#2b4d62"}"><path d="M12 21C5 15 2.500 11.500 2.500 8A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2c0 3.500-2.500 7-9.500 13z"/></svg>`).join("");
  $("hearts").setAttribute("aria-label", `${G.lives} chances left`); if (G.s) fit();
}
function mark(i) { if (G.over || G.open.has(i) || G.hits.has(i)) return; G.marks.has(i) ? G.marks.delete(i) : G.marks.add(i); sfx.mark(); clearTip(); draw(); }
function clearTip() { G.p.forEach((p) => p.classList.remove("tip")); if (!G.meta.n && G.meta.n !== 0) say(""); else if (G.moved) say(""); }
function reveal(i) {
  if (G.over || G.marks.has(i) || G.hits.has(i)) return; clearTip();
  if (G.open.has(i)) { // skaičius jau patenkintas – atverti likusius kaimynus
    const u = G.nb[i].filter((j) => !G.open.has(j) && !G.marks.has(j) && !G.hits.has(j)), f = G.nb[i].filter((j) => G.marks.has(j) || G.hits.has(j)).length;
    if (!u.length || f !== G.open.get(i)) { const c = G.open.get(i); near(i); return say(`${G.m.r[i][0]}: ${c === 0 ? "no storms" : c === 1 ? "1 storm" : c + " storms"} next door`, 2200); }
    u.forEach((j) => one(j)); return after();
  }
  one(i); after();
}
function near(i) { G.nb[i].forEach((j) => { const p = G.p[j]; G.g.insertBefore(p, G.t); p.classList.add("near"); }); clearTimeout(G.nt); const g = G; G.nt = setTimeout(() => g.p.forEach((p) => p.classList.remove("near")), 2200); }
function one(i) { if (G.over) return; G.moved = true; if (G.storms.has(i)) { G.hits.add(i); G.lives--; sfx.hit(); if (navigator.vibrate) try { navigator.vibrate(60); } catch {} say(`Storm over ${G.m.r[i][0]}!`, 1800); if (!G.lives) G.over = true; } else { S.spread(G.nb, G.storms, G.open, i); G.open.forEach((_, j) => G.marks.delete(j)); sfx.open(); say(G.m.r[i][0], 1200); } }
function after() { if (G.open.size === G.nb.length - G.storms.size) G.over = true; draw(); if (G.over) finish(G.lives > 0); }
function finish(win) {
  const stars = win ? Math.max(1, G.lives - (G.hints > 0 ? 1 : 0)) : 0, m = G.meta, e = $("end"); say("");
  if (win) { sfx.win(); if (m.n >= 0) save.done[m.n] = Math.max(save.done[m.n] || 0, stars); if (m.day) save.daily = m.day; keep(); }
  e.querySelector("h2").textContent = win ? "Map clear " + "★".repeat(stars) + "☆".repeat(3 - stars) : "Too many storms";
  e.querySelector("p").textContent = win ? (stars === 3 ? "No storm hit and no hints." : "Three stars need no hits and no hints.") : "The storms are shown on the map. The same map can be solved without guessing.";
  $("next").textContent = !win ? "Try again" : m.n >= 0 && m.n < L.length - 1 ? "Next map" : "Another map"; $("again").hidden = !win; G.win = win; setTimeout(() => { if (G && G.over) { e.classList.add("on"); view = { k: 1, x: 0, y: 0 }; fit(); $("next").focus({ preventScroll: true }); } }, win ? 500 : 900);
}
function hint() {
  if (G.over) return; G.hints++; clearTip();
  const wrong = [...G.marks].find((i) => !G.storms.has(i)); if (wrong !== undefined) { G.p[wrong].classList.add("tip"); return say(`The mark on ${G.m.r[wrong][0]} is wrong.`); }
  const known = new Set([...G.hits]); let d;
  for (let t = 0; t < 99; t++) { d = S.deduce(G.nb, G.open, known, G.storms.size); if (d.safe.length || !d.storm.length) break; const fresh = d.storm.filter((i) => !G.marks.has(i)); if (fresh.length) { fresh.forEach((i) => G.p[i].classList.add("tip")); return say(fresh.length > 1 ? "The numbers around them prove it: these are storms." : `The numbers around it prove it: ${G.m.r[fresh[0]][0]} is a storm.`); } d.storm.forEach((i) => known.add(i)); }
  if (d.safe.length) { const i = d.safe[0]; G.p[i].classList.add("tip"); const why = G.nb[i].find((j) => G.open.has(j) && G.nb[j].filter((q) => known.has(q)).length === G.open.get(j)); say(`${G.m.r[i][0]} is safe.` + (why !== undefined ? ` ${G.m.r[why][0]} already has all its storms.` : " Compare the numbers next to it.")); }
}
// ---- rodyklė: bakstelėjimas, laikymas, tempimas, du pirštai
const P = new Map(); let down = null, pinch = null; const stage = $("stage"), at = (e) => { const t = e.target.closest?.("[data-i]"); return t ? +t.dataset.i : -1; };
$("map").addEventListener("pointerdown", (e) => { if (!G) return; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { clearTimeout(down?.t); down = null; const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; return; } const i = at(e); down = { i, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, drag: false, btn: e.button }; if (i >= 0 && e.button === 0) down.t = setTimeout(() => { if (down && !down.drag) { mark(down.i); down = null; } }, 430); });
addEventListener("pointermove", (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && P.size === 2) { const [a, b] = [...P.values()]; view.k = Math.max(1, Math.min(5, (pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d)); return fit(); } if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.drag && Math.hypot(dx, dy) > 9) { down.drag = true; clearTimeout(down.t); } if (down.drag && view.k > 1) { view.x = down.vx + dx; view.y = down.vy + dy; fit(); } });
const up = (e) => { P.delete(e.pointerId); if (P.size < 2) pinch = null; if (!down) return; clearTimeout(down.t); const d = down; down = null; if (e.type === "pointercancel" || d.drag || d.i < 0) return; d.btn === 2 || mode !== false && !G.open.has(d.i) ? mark(d.i) : d.btn === 0 && reveal(d.i); };
addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("contextmenu", (e) => e.preventDefault());
const zoom = (f, cx, cy) => { const b = stage.getBoundingClientRect(), k = Math.max(1, Math.min(5, view.k * f)), q = k / view.k, x = (cx ?? b.left + b.width / 2) - b.left - b.width / 2, y = (cy ?? b.top + b.height / 2) - b.top - b.height / 2; view.x = x - (x - view.x) * q; view.y = y - (y - view.y) * q; view.k = k; fit(); };
$("map").addEventListener("wheel", (e) => { e.preventDefault(); if (G) zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
$("map").addEventListener("keydown", (e) => { const i = at(e); if (i < 0) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mode && !G.open.has(i) ? mark(i) : reveal(i); } else if (e.key === "m" || e.key === "M") mark(i); });
$("zi").onclick = () => zoom(1.5); $("zo").onclick = () => zoom(1 / 1.5); $("flag").onclick = () => { mode = !mode; $("flag").setAttribute("aria-pressed", mode); }; $("hint").onclick = hint; $("home").onclick = menu;
$("snd").onclick = () => { save.mute = !save.mute; keep(); spk(); }; addEventListener("resize", fit);
// ---- meniu
const level = (n) => start(L[n][0], L[n][1], L[n][2], { n, title: `${n + 1}. ${nameOf(L[n][0])}` });
const pool = Object.keys(M).filter((k) => M[k].r.length >= 14);
function custom(seed, meta) { const r = S.rng(seed); for (;;) { const k = pool[Math.floor(r() * pool.length)], nb = M[k].r.map((q) => q[5]), n = Math.round(nb.length * (0.17 + r() * 0.05)), m = S.make(nb, n, Math.floor(r() * 1e9), 3, 1, 600); if (m) return start(k, m.start, m.storms, { ...meta, title: `${meta.pre}: ${nameOf(k)}` }); } }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const daily = () => { const d = today(); custom([...d].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7), { pre: "Today", day: d }); };
const random = () => custom((Math.random() * 2 ** 31) | 0, { pre: "Random" });
const first = () => { let n = 0; while (n < L.length - 1 && save.done[n]) n++; return n; };
function menu() {
  G = null; $("app").hidden = true; $("menu").classList.add("on"); const f = first(), any = Object.keys(save.done).length;
  $("play").textContent = any === L.length ? "All " + L.length + " maps clear!" : any ? `Continue: map ${f + 1}` : "Play"; $("play").disabled = any === L.length; $("daily").textContent = save.daily === today() ? "Today’s map ✓" : "Today’s map";
  const box = $("levels"); box.textContent = "";
  L.forEach(([k], n) => { const b = document.createElement("button"), s = save.done[n] || 0; b.className = "lv" + (s ? " done" : ""); b.disabled = n > f + 2; const m = M[k];
    const t = document.createElement("small"); t.textContent = `${n + 1}. ${nameOf(k)}`; const v = el("svg", { viewBox: m.v, "aria-hidden": "true" }); el("path", { d: m.r.map((r) => r[1]).join("") + m.b.join("") }, v); const st = document.createElement("small"); st.className = "st"; st.textContent = s ? "★".repeat(s) + "☆".repeat(3 - s) : ""; st.setAttribute("aria-label", s ? `${s} of 3 stars` : ""); b.append(t, v, st); b.onclick = () => level(n); box.append(b); });
}
$("play").onclick = () => level(first()); $("daily").onclick = daily; $("rand").onclick = random;
$("next").onclick = () => { const m = G.meta; if (!G.win) return start(G.key, G.start, G.raw, m); m.n >= 0 && m.n < L.length - 1 ? level(m.n + 1) : random(); };
$("again").onclick = () => start(G.key, G.start, G.raw, G.meta);
spk(); menu(); if (!Object.keys(save.done).length) level(0); // naujas žaidėjas iškart patenka į pirmą žemėlapį
window.__storm = () => G;
})();
