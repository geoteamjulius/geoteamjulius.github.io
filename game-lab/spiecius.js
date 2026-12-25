// Move with one finger, the ship shoots by itself. Collect crystals, choose an upgrade, survive.
let me, E, shots, gems, t, spawn, kills, over, endT, pickq, cam, bossAt;
const UP = [
  ["Greitesni šūviai", "+20 % greičio", (m) => (m.rate *= 0.83)], ["Stipresni šūviai", "+1 žala", (m) => (m.dmg += 1)], ["Dar vienas šūvis", "šauna plačiau", (m) => m.n++],
  ["Kiaurai", "šūvis pramuša +1", (m) => m.pierce++], ["Greitesnis laivas", "+12 % greičio", (m) => (m.v *= 1.12)], ["Magnetas", "kristalai iš toliau", (m) => (m.mag *= 1.5)],
  ["Diskas", "sukasi aplink ir pjausto", (m) => m.disc++], ["Remontas", "+1 gyvybė", (m) => { m.max++; m.hp = Math.min(m.max, m.hp + 2); }], ["Sprogimai", "priešas sprogsta", (m) => m.boom++],
];
function reset() { me = { x: 0, y: 0, hp: 5, max: 5, inv: 0, v: 150, rate: 0.55, cd: 0, dmg: 1, n: 1, pierce: 0, mag: 80, disc: 0, boom: 0, xp: 0, need: 5, lv: 1, a: 0 }; E = []; shots = []; gems = []; t = 0; spawn = 0; kills = 0; over = false; pickq = null; bossAt = 60; cam = [0, 0]; parts = []; texts = []; }
const score = () => kills * 10 + Math.floor(t);
function choose() { const a = UP.slice().sort(() => Math.random() - 0.5).slice(0, 3); pickq = { a, t: 0 }; P.down = false; [0, 1, 2].forEach((i) => setTimeout(() => beep(440 * 1.25 ** i, 0.12, "triangle"), i * 80)); }
function hit(e, d) {
  e.hp -= d; e.fl = 0.08; if (e.hp > 0 || e.dead) return; e.dead = true; kills++; burst(e.x, e.y, e.c, e.boss ? 60 : 9, e.boss ? 300 : 150); beep(e.boss ? 90 : rnd(150, 210), e.boss ? 0.5 : 0.06, "square", 0.05);
  for (let i = 0; i < (e.boss ? 14 : 1); i++) gems.push({ x: e.x + (e.boss ? rnd(-40, 40) : 0), y: e.y + (e.boss ? rnd(-40, 40) : 0) }); if (e.boss) shake = 14;
  if (me.boom) { const r = 28 + me.boom * 14; burst(e.x, e.y, "#ffb703", 8, r * 4); for (const o of E) if (!o.dead && Math.hypot(o.x - e.x, o.y - e.y) < r + o.r) { o.hp -= me.boom; o.fl = 0.08; if (o.hp <= 0) hit(o, 0); } }
}
const game = {
  bg: "#101820",
  press() { if (over && endT > 0.6) reset(); },
  release() { if (pickq && pickq.t > 0.35) { const i = Math.floor((P.y - 230) / 100); if (i >= 0 && i < 3 && P.x > 40 && P.x < 360) { pickq.a[i][2](me); pickq = null; me.inv = Math.max(me.inv, 0.6); beep(700, 0.15, "triangle"); } } },
  update(dt) {
    if (over) { endT += dt; return; } if (pickq) { pickq.t += dt; return; } t += dt; me.inv -= dt;
    if (P.down) { const dx = P.x - P.sx, dy = P.y - P.sy, d = Math.hypot(dx, dy); if (d > 6) { const k = (Math.min(1, d / 40) * me.v * dt) / d; me.x += dx * k; me.y += dy * k; me.a = Math.atan2(dy, dx); } }
    const kx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), ky = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0); if (kx || ky) { const q = (me.v * dt) / Math.hypot(kx, ky); me.x += kx * q; me.y += ky * q; me.a = Math.atan2(ky, kx); }
    spawn -= dt;
    if (spawn < 0 && E.length < 160) {
      spawn = Math.max(0.12, 0.95 - t * 0.007); const a = rnd(0, 6.283), m = 1 + t / 60, k = Math.random(), base = { x: me.x + Math.cos(a) * 500, y: me.y + Math.sin(a) * 500, fl: 0 };
      E.push(k < 0.15 && t > 25 ? { ...base, r: 18, hp: 4 * m, v: 38, c: "#b388eb" } : k < 0.4 && t > 12 ? { ...base, r: 9, hp: m * 0.8, v: 105 + Math.min(50, t * 0.3), c: "#ffb703" } : { ...base, r: 12, hp: 1.6 * m, v: 58 + Math.min(40, t * 0.25), c: "#ff5d8f" });
    }
    if (t > bossAt) { const a = rnd(0, 6.283); E.push({ x: me.x + Math.cos(a) * 500, y: me.y + Math.sin(a) * 500, r: 38, hp: bossAt * 0.9, v: 62, c: "#ff4d6d", boss: true, fl: 0 }); say(me.x, me.y - 90, "Bosas!", "#ff4d6d"); beep(80, 0.6, "sawtooth"); bossAt += 60; }
    for (let i = 0; i < E.length; i++) {
      const e = E[i], d = Math.hypot(me.x - e.x, me.y - e.y) || 1; e.fl -= dt; e.x += ((me.x - e.x) / d) * e.v * dt; e.y += ((me.y - e.y) / d) * e.v * dt;
      for (let j = i + 1; j < E.length; j++) { const o = E[j], dx = o.x - e.x, dy = o.y - e.y, m = (e.r + o.r) * 0.85; if (Math.abs(dx) < m && Math.abs(dy) < m) { const q = Math.hypot(dx, dy) || 1; if (q < m) { const s = (m - q) / q / 2; e.x -= dx * s; e.y -= dy * s; o.x += dx * s; o.y += dy * s; } } }
      if (d < e.r + 10 && me.inv <= 0) { me.hp--; me.inv = 1; shake = 9; beep(140, 0.25, "sawtooth"); burst(me.x, me.y, "#fff", 14); if (me.hp <= 0) { over = true; endT = 0; best("spiecius", score()); return; } }
      for (let k = 0; k < me.disc; k++) { const a = t * 3.2 + (k * 6.283) / me.disc; if (!e.dead && e.fl <= 0 && Math.hypot(me.x + Math.cos(a) * 62 - e.x, me.y + Math.sin(a) * 62 - e.y) < e.r + 11) hit(e, 0.7 + me.dmg * 0.5); }
    }
    me.cd -= dt;
    if (me.cd <= 0) { let b = null, bd = 330; for (const e of E) { const d = Math.hypot(e.x - me.x, e.y - me.y); if (d < bd) { bd = d; b = e; } } if (b) { me.cd = me.rate; const a0 = Math.atan2(b.y - me.y, b.x - me.x); for (let i = 0; i < me.n; i++) { const a = a0 + (i - (me.n - 1) / 2) * 0.17; shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, t: 0.95, p: me.pierce, s: new Set() }); } beep(620, 0.03, "square", 0.025); } }
    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; for (const e of E) if (!e.dead && !s.s.has(e) && Math.abs(e.x - s.x) < e.r + 5 && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 5) { s.s.add(e); hit(e, me.dmg); if (s.p-- <= 0) { s.t = 0; break; } } }
    shots = shots.filter((s) => s.t > 0); E = E.filter((e) => !e.dead && Math.hypot(e.x - me.x, e.y - me.y) < 900);
    for (const q of gems) { const dx = me.x - q.x, dy = me.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < me.mag) { q.x += (dx / d) * 340 * dt; q.y += (dy / d) * 340 * dt; } if (d < 16) { q.got = true; me.xp++; beep(880, 0.04, "sine", 0.05); } }
    gems = gems.filter((q) => !q.got).slice(-250);
    if (me.xp >= me.need) { me.xp -= me.need; me.need = Math.round(me.need * 1.14 + 2); me.lv++; choose(); }
    cam = [me.x - 200, me.y - 350];
  },
  draw() {
    g.save(); g.translate(-cam[0], -cam[1]); g.strokeStyle = "#ffffff0d"; g.lineWidth = 1; g.beginPath(); const x0 = Math.floor((cam[0] - 600) / 50) * 50, y0 = Math.floor((cam[1] - 300) / 50) * 50; for (let i = 0; i < 34; i++) { g.moveTo(x0 + i * 50, y0); g.lineTo(x0 + i * 50, y0 + 1400); g.moveTo(x0, y0 + i * 50); g.lineTo(x0 + 1700, y0 + i * 50); } g.stroke();
    for (const q of gems) { g.fillStyle = "#4cc9f0"; g.save(); g.translate(q.x, q.y); g.rotate(0.785); g.fillRect(-4, -4, 8, 8); g.restore(); }
    for (const e of E) { circle(e.x, e.y, e.r, e.fl > 0 ? "#fff" : e.c); const a = Math.atan2(me.y - e.y, me.x - e.x); circle(e.x + Math.cos(a - 0.45) * e.r * 0.55, e.y + Math.sin(a - 0.45) * e.r * 0.55, e.r * 0.17, "#000b"); circle(e.x + Math.cos(a + 0.45) * e.r * 0.55, e.y + Math.sin(a + 0.45) * e.r * 0.55, e.r * 0.17, "#000b"); }
    for (const s of shots) circle(s.x, s.y, 4, "#ffe066");
    for (let k = 0; k < me.disc; k++) { const a = t * 3.2 + (k * 6.283) / me.disc; circle(me.x + Math.cos(a) * 62, me.y + Math.sin(a) * 62, 10, "#9be7ff"); }
    if (!over && (me.inv <= 0 || Math.floor(me.inv * 12) % 2)) { g.save(); g.translate(me.x, me.y); g.rotate(me.a); g.fillStyle = "#06d6a0"; g.beginPath(); g.moveTo(15, 0); g.lineTo(-10, -10); g.lineTo(-5, 0); g.lineTo(-10, 10); g.fill(); g.restore(); }
    drawFx(); g.restore(); g.fillStyle = "#070b0f"; g.fillRect(-4000, -4000, 3850, 9000); g.fillRect(550, -4000, 4000, 9000);
    if (P.down && !pickq && !over) { g.globalAlpha = 0.25; circle(P.sx, P.sy, 40, "#fff"); circle(P.x, P.y, 16, "#fff"); g.globalAlpha = 1; }
    g.fillStyle = "#ffffff22"; g.fillRect(20, 12, 360, 8); g.fillStyle = "#4cc9f0"; g.fillRect(20, 12, 360 * Math.min(1, me.xp / me.need), 8);
    label("♥".repeat(Math.max(0, me.hp)), 20, 40, 20, "#ff5d8f", "left"); label(Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0"), 200, 42, 24); label(score(), 380, 40, 20, "#fff", "right");
    if (t < 6 && !over) { label("Vilkite pirštu arba rodyklėmis – laivas juda", 200, 560, 16, "#fffc"); label("Šaudo pats. Rinkite kristalus!", 200, 585, 16, "#fffc"); }
    if (pickq) { g.fillStyle = "#000b"; g.fillRect(-4000, -4000, 9000, 9000); label("Lygis " + me.lv + " – pasirinkite", 200, 180, 26, "#ffd166"); pickq.a.forEach((u, i) => { g.fillStyle = "#1d3557"; g.beginPath(); g.roundRect(40, 232 + i * 100, 320, 86, 14); g.fill(); label(u[0], 200, 262 + i * 100, 22); label(u[1], 200, 292 + i * 100, 15, "#9be7ff"); }); }
    if (over) endCard(score(), best("spiecius", score()));
  },
};
const K = {}; addEventListener("keydown", (e) => { K[e.code] = true; if (pickq && /^Digit[123]$/.test(e.code) && pickq.t > 0.35) { pickq.a[e.code[5] - 1][2](me); pickq = null; me.inv = Math.max(me.inv, 0.6); } }); addEventListener("keyup", (e) => (K[e.code] = false));
reset(); requestAnimationFrame(frame);
