// One tap: leave the orbit and fly to the next planet before this one falls apart.
// Every 5 planets a new zone with its own obstacle. Grey = bounces the ball back, red = ends the run.
let pl, me, cam, score, combo, over, endT, stars, made, banner;
const STEP = 5, ZONES = [["", ""], ["wall", "Moving walls bounce you back"], ["moon", "Red moons guard the planets"], ["gate", "Fly through the moving gap"], ["blade", "Watch the spinning blades"], ["", "Everything at once"]];
const BGS = ["#0b132b", "#14213d", "#2b0f1e", "#0f2b26", "#251036", "#2a1a0a"];
const zone = (lv) => Math.min(ZONES.length - 1, Math.max(0, Math.floor(lv / STEP)));
function pieces(p) { // x1, y1, x2, y2, half width, hot
  const k = p.ob; if (!k) return []; const s = Math.sin(p.ph * 1.5), x = p.ox, y = p.oy;
  if (k === "wall") return [[x + s * 85 - 34, y, x + s * 85 + 34, y, 7, false]];
  if (k === "gate") return [[-300, y, x + s * 55 - 78, y, 5, true], [x + s * 55 + 78, y, 700, y, 5, true]];
  if (k === "blade") { const a = p.ph * 1.3, c = Math.cos(a) * 34, q = Math.sin(a) * 34; return [[x - c, y - q, x + c, y + q, 5, true]]; }
  const a = p.ph * 1.7, mx = p.x + Math.cos(a) * (p.o + 24), my = p.y + Math.sin(a) * (p.o + 24); return [[mx, my, mx, my, 9, true]];
}
function crash() { // flying ball against the obstacles; true = the run is over
  for (const p of pl) for (const z of pieces(p)) {
    const ux = z[2] - z[0], uy = z[3] - z[1], l = ux * ux + uy * uy, k = l ? Math.max(0, Math.min(1, ((me.x - z[0]) * ux + (me.y - z[1]) * uy) / l)) : 0, dx = me.x - z[0] - ux * k, dy = me.y - z[1] - uy * k, d = Math.hypot(dx, dy) || 0.01, m = 7 + z[4];
    if (d >= m) continue; if (z[5]) { die(); return true; }
    const nx = dx / d, ny = dy / d, v = me.vx * nx + me.vy * ny; me.x += nx * (m - d); me.y += ny * (m - d); if (v < 0) { me.vx -= 2 * v * nx; me.vy -= 2 * v * ny; me.from = null; burst(me.x, me.y, "#cbd5e1", 10); beep(180, 0.08, "square"); shake = 4; }
  }
  return false;
}
const COL = ["#ff7b54", "#ffb26b", "#ffd56f", "#6bcb77", "#4d96ff", "#b388eb", "#ff5d8f"];
function add() {
  const l = pl[pl.length - 1], lv = made++, r = Math.max(15, 40 - lv * 0.7) * rnd(0.85, 1.1), z = zone(lv), first = lv % STEP === 0, ob = !z || (!first && Math.random() < 0.25) ? "" : z < 5 ? ZONES[z][0] : ZONES[1 + Math.floor(Math.random() * 4)][0], mid = ob && ob !== "moon", x = lv ? Math.max(70, Math.min(330, l.x + (Math.random() < 0.5 ? -1 : 1) * rnd(50, 200))) : 200;
  if (ob) l.t += 2.5; const y = l.y - (mid ? rnd(235, 270) : rnd(165, 215));
  pl.push({ lv, ob, ox: (l.x0 + x) / 2, oy: (l.y - l.o + y + r + 30) / 2, x, x0: x, y, r, o: r + Math.max(24, 42 - lv * 0.5), c: COL[lv % 7], t: Math.max(2.6, 7 - lv * 0.12), mv: lv > 7 && Math.random() < 0.45 ? rnd(20, 45) : 0, ph: rnd(0, 6) });
}
function reset() { made = 0; banner = { t: 0 }; game.bg = BGS[0]; pl = [{ lv: -1, x: 200, x0: 200, y: 540, r: 36, o: 74, c: "#8ecae6", t: 99, mv: 0, ph: 0 }]; for (let i = 0; i < 5; i++) add(); me = { on: pl[0], a: 2, d: 1, x: 0, y: 0, vx: 0, vy: 0, trail: [], fly: 0 }; cam = 0; score = 0; combo = 0; over = false; stars = Array.from({ length: 50 }, () => [rnd(-100, 500), rnd(0, 700), rnd(0.5, 1.8)]); }
const game = {
  bg: "#0b132b",
  press() {
    if (over) { if (endT > 0.5) reset(); return; } const p = me.on; if (!p) return;
    const v = 430 + Math.min(200, score * 3); me.vx = -Math.sin(me.a) * me.d * v; me.vy = Math.cos(me.a) * me.d * v; me.from = me.src = p; me.on = null; me.fly = 0; beep(520, 0.07, "triangle");
  },
  update(dt) {
    if (over) { endT += dt; return; } banner.t -= dt;
    for (const p of pl) { p.ph += dt; p.x = p.x0 + Math.sin(p.ph * 1.6) * p.mv; }
    if (me.on) {
      const p = me.on; me.a += me.d * dt * (2.7 + Math.min(1.6, score * 0.025)); me.x = p.x + Math.cos(me.a) * p.o; me.y = p.y + Math.sin(me.a) * p.o;
      if (pl[0] !== p || score) { p.t -= dt; if (p.t < 0) { burst(p.x, p.y, p.c, 40, 260); return die(); } }
    } else {
      me.x += me.vx * dt; me.y += me.vy * dt; me.fly += dt; if (crash()) return;
      for (const p of pl) {
        if (p === me.from) continue; const dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy); if (d > p.o) continue;
        const sp = Math.hypot(me.vx, me.vy), miss = Math.abs(dx * me.vy - dy * me.vx) / sp, skip = pl.indexOf(p) - pl.indexOf(me.src), neat = skip > 0 && miss > p.r * 0.95;
        me.a = Math.atan2(dy, dx); me.d = dx * me.vy - dy * me.vx > 0 ? 1 : -1; me.on = p; combo = neat ? combo + 1 : 0;
        if (skip > 0) { const pts = skip * (1 + Math.min(combo, 5)); score += pts; say(p.x, p.y - p.o - 8, neat ? "Clean! +" + pts : "+" + pts, neat ? "#ffd166" : "#fff"); while (pl.indexOf(p) > 1) pl.shift(); while (pl.length < 7) add(); const z = zone(p.lv + 1); if (z > zone(me.src.lv + 1)) { banner = { t: 2.6, z }; game.bg = BGS[z]; } }
        burst(me.x, me.y, p.c, neat ? 18 : 8); beep(330 * 1.1 ** Math.min(combo * 2 + 1, 12), 0.12, "triangle"); break;
      }
      if (!me.on && (me.x < -30 || me.x > 430 || me.y - cam < -160 || me.y - cam > 740)) return die();
    }
    me.trail.push([me.x, me.y]); if (me.trail.length > 16) me.trail.shift();
    const want = (me.on ? me.on.y : cam + 520) - 520; cam += (want - cam) * Math.min(1, dt * 5);
  },
  draw() {
    for (const s of stars) circle(s[0], (((s[1] - cam * 0.2 * s[2]) % 700) + 700) % 700, s[2], "#ffffff55");
    g.save(); g.translate(0, -cam);
    for (const p of pl) {
      g.strokeStyle = p.c + "55"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.o, 0, 7); g.stroke();
      if (p === me.on && p.t < 90) { g.strokeStyle = p.t < 1.5 ? "#ff4d6d" : "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, p.r + 6, -1.57, -1.57 + 6.283 * Math.min(1, p.t / 7)); g.stroke(); }
      const j = p === me.on && p.t < 1.5 ? rnd(-2, 2) : 0; circle(p.x + j, p.y, p.r, p.c); circle(p.x - p.r * 0.3 + j, p.y - p.r * 0.3, p.r * 0.3, "#ffffff44");
    }
    g.lineCap = "round"; const line = (z, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(z[2] + 0.01, z[3]); g.stroke(); };
    for (const p of pl) { if (p.ob === "moon") { g.strokeStyle = "#ff4d6d33"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.o + 24, 0, 7); g.stroke(); } for (const z of pieces(p)) if (z[5]) { line(z, z[4] * 2 + 8, "#ff4d0033"); line(z, z[4] * 2, "#ff3b30"); line(z, z[4], "#ffb199"); } else { line(z, z[4] * 2, "#cbd5e1"); line(z, z[4] * 2 - 5, "#64748b"); } } g.lineCap = "butt";
    me.trail.forEach((q, i) => { g.globalAlpha = i / 20; circle(q[0], q[1], (6 * i) / 16, "#fff"); }); g.globalAlpha = 1; if (!over) circle(me.x, me.y, 8, "#fff"); drawFx(); g.restore();
    label(score, 200, 50, 48); label("Best " + best("orbita", score), 200, 86, 14, "#fff9");
    if (banner.t > 0 && !over) { g.globalAlpha = Math.min(1, banner.t); label("Zone " + (banner.z + 1), 200, 140, 30, "#ffd166"); label(ZONES[banner.z][1], 200, 172, 17); g.globalAlpha = 1; }
    if (!score && !over) label("Tap when the dot is heading for the next planet", 200, 660, 16, "#fffc"); if (over) endCard(score, best("orbita", score));
  },
};
function die() { over = true; endT = 0; me.on = null; shake = 12; burst(me.x, me.y, "#fff", 30, 260); beep(120, 0.4, "sawtooth"); best("orbita", score); }
reset(); requestAnimationFrame(frame);
