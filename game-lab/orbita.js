// One tap: leave the orbit and fly to the next planet before this one falls apart.
let pl, me, cam, score, combo, over, endT, stars, made;
const COL = ["#ff7b54", "#ffb26b", "#ffd56f", "#6bcb77", "#4d96ff", "#b388eb", "#ff5d8f"];
function add() {
  const l = pl[pl.length - 1], lv = made++, r = Math.max(15, 40 - lv * 0.7) * rnd(0.85, 1.1), x = lv ? Math.max(70, Math.min(330, l.x + (Math.random() < 0.5 ? -1 : 1) * rnd(50, 200))) : 200;
  pl.push({ x, x0: x, y: l.y - rnd(165, 215), r, o: r + Math.max(24, 42 - lv * 0.5), c: COL[lv % 7], t: Math.max(2.6, 7 - lv * 0.12), mv: lv > 7 && Math.random() < 0.45 ? rnd(20, 45) : 0, ph: rnd(0, 6) });
}
function reset() { made = 0; pl = [{ x: 200, x0: 200, y: 540, r: 36, o: 74, c: "#8ecae6", t: 99, mv: 0, ph: 0 }]; for (let i = 0; i < 5; i++) add(); me = { on: pl[0], a: 2, d: 1, x: 0, y: 0, vx: 0, vy: 0, trail: [], fly: 0 }; cam = 0; score = 0; combo = 0; over = false; stars = Array.from({ length: 50 }, () => [rnd(-100, 500), rnd(0, 700), rnd(0.5, 1.8)]); }
const game = {
  bg: "#0b132b",
  press() {
    if (over) { if (endT > 0.5) reset(); return; } const p = me.on; if (!p) return;
    const v = 430 + Math.min(200, score * 3); me.vx = -Math.sin(me.a) * me.d * v; me.vy = Math.cos(me.a) * me.d * v; me.from = p; me.on = null; me.fly = 0; beep(520, 0.07, "triangle");
  },
  update(dt) {
    if (over) { endT += dt; return; }
    for (const p of pl) { p.ph += dt; p.x = p.x0 + Math.sin(p.ph * 1.6) * p.mv; }
    if (me.on) {
      const p = me.on; me.a += me.d * dt * (2.7 + Math.min(1.6, score * 0.025)); me.x = p.x + Math.cos(me.a) * p.o; me.y = p.y + Math.sin(me.a) * p.o;
      if (pl[0] !== p || score) { p.t -= dt; if (p.t < 0) { burst(p.x, p.y, p.c, 40, 260); return die(); } }
    } else {
      me.x += me.vx * dt; me.y += me.vy * dt; me.fly += dt;
      for (const p of pl) {
        if (p === me.from) continue; const dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy); if (d > p.o) continue;
        const sp = Math.hypot(me.vx, me.vy), miss = Math.abs(dx * me.vy - dy * me.vx) / sp, skip = pl.indexOf(p) - pl.indexOf(me.from), neat = miss > p.r * 0.95;
        me.a = Math.atan2(dy, dx); me.d = dx * me.vy - dy * me.vx > 0 ? 1 : -1; me.on = p; combo = neat ? combo + 1 : 0;
        if (skip > 0) { const pts = skip * (1 + Math.min(combo, 5)); score += pts; say(p.x, p.y - p.o - 8, neat ? "Švaru! +" + pts : "+" + pts, neat ? "#ffd166" : "#fff"); while (pl.indexOf(p) > 1) pl.shift(); while (pl.length < 7) add(); }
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
    me.trail.forEach((q, i) => { g.globalAlpha = i / 20; circle(q[0], q[1], (6 * i) / 16, "#fff"); }); g.globalAlpha = 1; if (!over) circle(me.x, me.y, 8, "#fff"); drawFx(); g.restore();
    label(score, 200, 50, 48); label("Geriausias " + best("orbita", score), 200, 86, 14, "#fff9");
    if (!score && !over) label("Bakstelėkite, kai taškas skries į kitą planetą", 200, 660, 16, "#fffc"); if (over) endCard(score, best("orbita", score));
  },
};
function die() { over = true; endT = 0; me.on = null; shake = 12; burst(me.x, me.y, "#fff", 30, 260); beep(120, 0.4, "sawtooth"); best("orbita", score); }
reset(); requestAnimationFrame(frame);
