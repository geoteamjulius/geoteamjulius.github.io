// One tap: leave the orbit and fly to the next planet before this one falls apart.
// Every 8 planets a new zone with its own obstacle. Grey = bounces the ball back, red = ends the run.
let pl, me, cam, score, combo, over, endT, stars, made, banner;
const STEP = 8, ZONES = [["", ""], ["wall", "Moving walls bounce you back"], ["moon", "Red moons guard the planets"], ["gate", "Fly through the moving gap"], ["blade", "Watch the spinning blades"], ["", "Everything at once"]];
const BGS = ["#0b132b", "#14213d", "#2b0f1e", "#0f2b26", "#251036", "#2a1a0a"];
// Safe zones: the planet before every new zone has no timer. Saving it (credits or an ad) makes it a lasting start point.
const SAVE = "lab-orbita-save"; let run, learn, menu = [];
const bank = (() => { try { const b = JSON.parse(localStorage[SAVE]); if (b.cr >= 0 && b.n >= 0 && b.sc >= 0) return b; } catch {} return { cr: 0, n: 0, sc: 0 }; })();
const keep = () => { try { localStorage[SAVE] = JSON.stringify(bank); } catch {} };
const cost = (n) => 5 + 10 * n;
const PORTAL = /[?&]portal\b/.test(location.search), KEYS = matchMedia("(hover: hover) and (pointer: fine)").matches, back = document.querySelector("a"); // ?portal: no ad entry and no link out
function secure(free) { // stores the last safe zone reached in this run
  if (run.n <= bank.n) return false; if (!free) { if (bank.cr < cost(run.n)) { beep(140, 0.15, "sawtooth"); return false; } bank.cr -= cost(run.n); }
  bank.n = run.n; bank.sc = run.sc; keep(); [0, 1, 2].forEach((i) => setTimeout(() => beep(520 * 1.25 ** i, 0.12, "triangle"), i * 80)); return true;
}
const resume = () => reset(bank.n, bank.sc), onSave = () => me.on?.safe && run.n > bank.n && P.x > 22 && P.x < 238 && P.y > 628 && P.y < 690;
const FAST = [[2, 248, "#3a5a98"], [3, 318, "#9d4edd"]], boost = () => (P.y > 628 && P.y < 690 ? FAST.find((b) => P.x > b[1] && P.x < b[1] + 64)?.[0] : 0) || 1; // these buttons shoot at once, 2 or 3 times faster
function endMenu() {
  menu = []; const n = run.n, old = bank.n;
  if (n > old) { menu.push([`Save zone ${n + 1} and continue`, bank.cr >= cost(n) ? `for ◆ ${cost(n)}` : `◆ ${cost(n)} needed, you have ◆ ${bank.cr}`, () => secure(false) && resume(), bank.cr >= cost(n)], [`Save zone ${n + 1} and continue`, "watch an ad (test version: no ad)", () => secure(true) && resume(), true]); if (PORTAL) menu.pop(); }
  if (old) menu.push([`Continue from zone ${old + 1}`, "your saved zone", resume, true]);
  if (menu.length) menu.push(["New run", "from the first planet", () => reset(), true]);
}
const spot = (i) => 330 + i * 84;
function card() {
  g.fillStyle = "#000b"; g.fillRect(-4000, -4000, 9000, 9000); label(run.title || "Game over", 200, 170, 38); if (!run.title) label("Score: " + score, 200, 222, 26); label("Best: " + best("orbita", score) + "   ◆ " + bank.cr, 200, 262, 18, "#ffd166"); if (!menu.length) label("Tap to play again", 200, 400, 20, "#9be7ff");
  menu.forEach((b, i) => { g.globalAlpha = b[3] ? 1 : 0.5; g.fillStyle = i ? "#1d3557" : "#1b6b52"; g.beginPath(); g.roundRect(40, spot(i), 320, 74, 14); g.fill(); label(b[0], 200, spot(i) + 26, 19); label(b[1], 200, spot(i) + 52, 14, "#9be7ff"); g.globalAlpha = 1; });
}
const zone = (lv) => Math.min(ZONES.length - 1, Math.max(0, Math.floor(lv / STEP)));
// Side walls slide up and down along both screen edges and bounce a lost ball back in.
const sides = (p) => [[6, 0], [394, 2.4]].map(([x, d]) => { const y = p.y - 95 + Math.sin(p.ph * 1.2 + d) * 75; return [x, y - 65, x, y + 65, 6, false]; });
const pieces = (p) => [...sides(p), ...inner(p)];
function inner(p) { // x1, y1, x2, y2, half width, hot
  const k = p.ob; if (!k) return []; const s = Math.sin(p.ph * 1.1), x = p.ox, y = p.oy;
  if (k === "wall") return [[x + s * 85 - 26, y, x + s * 85 + 26, y, 7, false]];
  if (k === "gate") return [[-300, y, x + s * 50 - 105, y, 5, true], [x + s * 50 + 105, y, 700, y, 5, true]];
  if (k === "blade") { const a = p.ph * 0.9, c = Math.cos(a) * 26, q = Math.sin(a) * 26, m = x + s * 85; return [[m - c, y - q, m + c, y + q, 5, true]]; } // slides aside, so the way opens again and again
  const a = p.ph * 1.1, mx = p.x + Math.cos(a) * (p.o + 24), my = p.y + Math.sin(a) * (p.o + 24); return [[mx, my, mx, my, 7, true]];
}
// First game ever: the aim line turns green when a tap would reach the next planet, and a miss from the first planets costs nothing.
function aimed() { const n = pl[pl.indexOf(me.on) + 1], vx = -Math.sin(me.a) * me.d, vy = Math.cos(me.a) * me.d, dx = n.x - me.x, dy = n.y - me.y; return dx * vx + dy * vy > 0 && Math.abs(dx * vy - dy * vx) < n.o * 0.85; }
function missed() { const p = me.src; if (!learn || !pl.includes(p) || p.lv > 1) return die(); me.on = p; p.t = Math.max(p.t, 6); me.trail = []; say(p.x, p.y - p.o - 14, "Missed! Try again", "#ffd166"); beep(200, 0.15, "triangle"); }
function crash() { // flying ball against the obstacles; true = the run is over
  for (const p of pl) for (const z of pieces(p)) {
    const ux = z[2] - z[0], uy = z[3] - z[1], l = ux * ux + uy * uy, k = l ? Math.max(0, Math.min(1, ((me.x - z[0]) * ux + (me.y - z[1]) * uy) / l)) : 0, dx = me.x - z[0] - ux * k, dy = me.y - z[1] - uy * k, d = Math.hypot(dx, dy) || 0.01, m = 7 + z[4];
    if (d >= m) continue; if (z[5]) { die(); return true; }
    const nx = dx / d, ny = dy / d, v = me.vx * nx + me.vy * ny; me.x += nx * (m - d); me.y += ny * (m - d); if (v < 0) { me.vx -= 2 * v * nx; me.vy -= 2 * v * ny; me.from = null; me.b = true; burst(me.x, me.y, "#cbd5e1", 10); beep(180, 0.08, "square"); shake = 4; }
  }
  return false;
}
const COL = ["#ff7b54", "#ffb26b", "#ffd56f", "#6bcb77", "#4d96ff", "#b388eb", "#ff5d8f"];
function add() {
  let x; const l = pl[pl.length - 1], lv = made++, r = Math.max(15, 40 - lv * 0.4) * rnd(0.85, 1.1), z = zone(lv), first = lv % STEP === 0, safe = lv % STEP === STEP - 1, ob = !z || safe || (!first && Math.random() < 0.25) ? "" : z < 5 ? ZONES[z][0] : ZONES[1 + Math.floor(Math.random() * 4)][0], mid = ob && ob !== "moon"; x = lv ? l.x0 + (Math.random() < 0.5 ? -1 : 1) * rnd(50, 200) : 200;
  const o = r + Math.max(32, 46 - lv * 0.3), mv = !safe && lv > 7 && Math.random() < 0.45 ? rnd(20, 45) : 0, e = 20 + o + mv; x = Math.max(e, Math.min(W - e, x));
  if (ob) l.t += 2.5; const y = l.y - (mid ? rnd(260, 290) : rnd(185, 230));
  pl.push({ lv, safe, ob, ox: (l.x0 + x) / 2, oy: (l.y - l.o + y + r + 30) / 2, x, x0: x, y, r, o, c: safe ? "#06d6a0" : COL[lv % 7], t: Math.max(4, 9 - lv * 0.1), mv, ph: rnd(0, 6) });
}
function reset(n = 0, sc = 0) { learn = !best("orbita", 0); made = n * STEP; run = { n, sc, top: made - 1 }; const z0 = zone(made); banner = { t: n ? 2.6 : 0, z: z0, n }; game.bg = BGS[z0]; pl = [{ lv: made - 1, safe: true, x: 200, x0: 200, y: 540, r: 36, o: 74, c: n ? "#06d6a0" : "#8ecae6", t: 99, mv: 0, ph: 0 }]; for (let i = 0; i < 5; i++) add(); me = { on: pl[0], a: 2, d: 1, x: 0, y: 0, vx: 0, vy: 0, trail: [], fly: 0 }; cam = 0; score = sc; combo = 0; over = false; stars = Array.from({ length: 50 }, () => [rnd(-100, 500), rnd(0, 700), rnd(0.5, 1.8)]); }
const game = {
  bg: "#0b132b",
  press() {
    if (P.x > 340 && P.y < 60) { mute(); return; }
    if (over) { if (endT < 0.5) return; if (!menu.length) return reset(); const i = menu.findIndex((_, k) => P.x > 40 && P.x < 360 && P.y > spot(k) && P.y < spot(k) + 74); if (i >= 0) menu[i][2](); return; }
    const p = me.on; if (!p) return; if (onSave()) { if (secure(false)) say(200, 590 + cam, "Zone saved!", "#06d6a0"); else say(200, 590 + cam, `${cost(run.n) - bank.cr} more credits needed`); return; }
    me.k = boost(); const v = (400 + Math.min(100, score)) * me.k; me.vx = -Math.sin(me.a) * me.d * v; me.vy = Math.cos(me.a) * me.d * v; me.from = me.src = p; me.on = null; me.b = false; me.fly = 0; beep(520 * (0.7 + 0.3 * me.k), 0.07, "triangle"); if (me.k > 1) burst(me.x, me.y, "#c77dff", 8 * me.k);
  },
  update(dt) {
    if (over) { endT += dt; return; } banner.t -= dt;
    for (const p of pl) { p.ph += dt; p.x = p.x0 + Math.sin(p.ph * 1.6) * p.mv; }
    if (me.on) {
      const p = me.on; me.a += me.d * dt * (2.1 + Math.min(0.9, score * 0.01)); me.x = p.x + Math.cos(me.a) * p.o; me.y = p.y + Math.sin(me.a) * p.o;
      if (!p.safe) { p.t -= dt; if (p.t < 0) { burst(p.x, p.y, p.c, 40, 260); return die(); } }
    } else for (let n = Math.ceil((Math.hypot(me.vx, me.vy) * dt) / 6), h = dt / n; n-- > 0 && !me.on; ) { // small steps, so a fast ball cannot jump through a wall
      me.x += me.vx * h; me.y += me.vy * h; me.fly += h; if (crash()) return;
      for (const p of pl) {
        if (p === me.from) continue; const dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy); if (d > p.o) continue;
        const sp = Math.hypot(me.vx, me.vy), miss = Math.abs(dx * me.vy - dy * me.vx) / sp, skip = p.lv - run.top, neat = skip > 0 && miss > p.r * 0.95;
        me.a = Math.atan2(dy, dx); me.d = dx * me.vy - dy * me.vx > 0 ? 1 : -1; me.on = p; combo = neat ? combo + 1 : 0;
        if (skip > 0) { run.top = p.lv; const pts = skip * (1 + Math.min(combo, 5)) + (me.b ? 1 : 0); score += pts; say(p.x, p.y - p.o - 8, (me.b ? "Bounce! +" : neat ? "Clean! +" : "+") + pts, neat || me.b ? "#ffd166" : "#fff"); while (pl.indexOf(p) > 1) pl.shift(); while (pl.length < 7) add(); bank.cr += neat ? 2 : 1; keep(); const n = Math.floor((p.lv + 1) / STEP), z = zone(p.lv + 1); if (n > run.n) { run = { n, sc: score, top: p.lv }; banner = { t: 2.6, z, n }; game.bg = BGS[z]; } }
        burst(me.x, me.y, p.c, neat ? 18 : 8); beep(330 * 1.1 ** Math.min(combo * 2 + 1, 12), 0.12, "triangle"); break;
      }
      if (!me.on && (me.x < -30 || me.x > 430 || me.y - cam < -160 || me.y - cam > 740 || me.fly > 6)) return missed();
    }
    me.trail.push([me.x, me.y]); if (me.trail.length > 16) me.trail.shift();
    const want = (me.on ? me.on.y : cam + 520) - 520; cam += (want - cam) * Math.min(1, dt * 5);
  },
  draw() {
    back.hidden = PORTAL || (!over && (score > 0 || run.n > 0)); // the link would cover the save button on small phones
    for (const s of stars) circle(s[0], (((s[1] - cam * 0.2 * s[2]) % 700) + 700) % 700, s[2], "#ffffff55");
    g.save(); g.translate(0, -cam);
    for (const p of pl) {
      g.strokeStyle = p.c + "55"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.o, 0, 7); g.stroke();
      if (p.safe && p.lv >= 0) { g.strokeStyle = "#ffffffaa"; g.lineWidth = 3; g.setLineDash([7, 6]); g.beginPath(); g.arc(p.x, p.y, p.r + 7, 0, 7); g.stroke(); g.setLineDash([]); }
      if (p === me.on && !p.safe) { g.strokeStyle = p.t < 1.5 ? "#ff4d6d" : "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, p.r + 6, -1.57, -1.57 + 6.283 * Math.min(1, p.t / 7)); g.stroke(); }
      const j = p === me.on && p.t < 1.5 ? rnd(-2, 2) : 0; circle(p.x + j, p.y, p.r, p.c); circle(p.x - p.r * 0.3 + j, p.y - p.r * 0.3, p.r * 0.3, "#ffffff44"); if (p.safe && p.lv >= 0) label("SAFE", p.x, p.y, 15, "#04382c");
    }
    if (me.on && (me.on.lv < 3 || me.on.safe) && !over) { const go = me.on.lv < 3 && aimed(), a = -Math.sin(me.a) * me.d, b = Math.cos(me.a) * me.d; for (let i = 1; i < 12; i++) circle(me.x + a * i * 17, me.y + b * i * 17, go ? 3.2 : 2.2, go ? "#5dfc9b" : "#ffffff88"); } // aim help at the start
    g.lineCap = "round"; const line = (z, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(z[2] + 0.01, z[3]); g.stroke(); };
    for (const p of pl) { if (p.ob === "moon") { g.strokeStyle = "#ff4d6d33"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.o + 24, 0, 7); g.stroke(); } for (const z of pieces(p)) if (z[5]) { line(z, z[4] * 2 + 8, "#ff4d0033"); line(z, z[4] * 2, "#ff3b30"); line(z, z[4], "#ffb199"); } else { line(z, z[4] * 2, "#cbd5e1"); line(z, z[4] * 2 - 5, "#64748b"); } } g.lineCap = "butt";
    me.trail.forEach((q, i) => { g.globalAlpha = i / 20; circle(q[0], q[1], (6 * i) / 16, "#fff"); }); g.globalAlpha = 1; if (!over) circle(me.x, me.y, 8, "#fff"); drawFx(); g.restore();
    label(score, 200, 50, 48); label("Best " + best("orbita", score), 200, 86, 14, "#fff9");
    label(muted ? "🔇" : "🔊", 372, 30, 20);
    if (banner.t > 0 && !over) { g.globalAlpha = Math.min(1, banner.t); label("Zone " + (banner.n + 1), 200, 140, 30, "#ffd166"); label(ZONES[banner.z][1], 200, 172, 17); g.globalAlpha = 1; }
    if (!score && !over) label("Tap when the line turns green", 200, 612, 16, "#fffc"); if (!score && !over && KEYS) label("Space, 2 or 3 to shoot", 130, 660, 14, "#fff9"); if (over) return card(); label("◆ " + bank.cr, 24, 30, 18, "#4cc9f0", "left");
    for (const [k, x, c] of FAST) { g.globalAlpha = me.on ? 0.95 : 0.35; g.fillStyle = c; g.beginPath(); g.roundRect(x, 628, 64, 62, 14); g.fill(); label("×" + k, x + 32, 650, 24); label("speed", x + 32, 674, 12, "#fffc"); g.globalAlpha = 1; }
    if (me.on?.safe && run.n > bank.n) { const can = bank.cr >= cost(run.n); g.globalAlpha = can ? 1 : 0.6; g.fillStyle = can ? "#1b6b52" : "#1d3557"; g.beginPath(); g.roundRect(22, 628, 216, 62, 14); g.fill(); label("Save this zone", 130, 648, 18); label("◆ " + cost(run.n), 130, 672, 15, "#ffd166"); g.globalAlpha = 1; }
    else if (me.on?.safe && run.n && run.n === bank.n) label("Zone saved – no rush here", 130, 660, 15, "#fffc");
  },
};
function die() { over = true; endT = 0; me.on = null; shake = 12; burst(me.x, me.y, "#fff", 30, 260); beep(120, 0.4, "sawtooth"); best("orbita", score); keep(); endMenu(); }
addEventListener("keydown", (e) => { // Space shoots, 2 and 3 are the fast shots, S saves the zone, M turns sound off; in the menu 1-4 pick a line
  const d = +e.key, sp = e.key === " "; if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; let x = 200, y = 350;
  if (e.code === "KeyM") return mute();
  if (over && menu.length) { const i = sp ? (run.n > bank.n ? -1 : 0) : d - 1; if (sp) e.preventDefault(); if (!menu[i]) return; y = spot(i) + 37; } // Space never spends credits or drops an unsaved zone
  else if (sp) e.preventDefault(); else if (!over && (d === 2 || d === 3)) { x = FAST[d - 2][1] + 32; y = 659; } else if (!over && e.code === "KeyS" && me.on?.safe && run.n > bank.n) { x = 130; y = 659; } else return;
  P.x = x; P.y = y; sound(); game.press();
});
minFont = 11.5; reset(); if (bank.n) { over = true; endT = 0; run.title = "Planet Skipper"; endMenu(); }
requestAnimationFrame(frame);
