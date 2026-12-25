// Drop planets; two equal ones merge into a bigger one.
const R = [13, 19, 26, 34, 43, 53, 64, 76, 89, 103], C = ["#c9d1d9", "#ff8fa3", "#ffb703", "#8ecae6", "#90be6d", "#f3722c", "#b388eb", "#43aa8b", "#f9c74f", "#ff5d8f"];
const L = 25, RI = 375, FL = 660, TOP = 150;
let B, cur, nxt, wait, score, over, chain, chainT, endT;
const pick = () => Math.floor(Math.random() * 4);
function reset() { B = []; cur = 0; nxt = pick(); wait = 0; score = 0; over = false; chain = 0; chainT = 0; }
const clampX = (k) => Math.max(L + R[k], Math.min(RI - R[k], P.x));
const game = {
  bg: "#141432",
  release() {
    if (over) { if (endT > 0.6) reset(); return; } if (wait > 0) return;
    B.push({ x: clampX(cur) + rnd(-0.5, 0.5), y: 95, vx: 0, vy: 120, k: cur, age: 0, hi: 0, pop: 0 }); cur = nxt; nxt = pick(); wait = 0.45; beep(220, 0.05);
  },
  update(dt) {
    if (over) { endT += dt; return; }
    wait -= dt; chainT -= dt; if (chainT < 0) chain = 0;
    const n = 6, h = dt / n; if (!h) return;
    for (let s = 0; s < n; s++) {
      for (const b of B) { b.vy += 1300 * h; b.px = b.x; b.py = b.y; b.x += b.vx * h; b.y += b.vy * h; }
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
          const a = B[i], b = B[j]; if (a.dead || b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y, m = R[a.k] + R[b.k], d2 = dx * dx + dy * dy; if (d2 >= m * m) continue;
          if (a.k === b.k && a.k < R.length - 1) { merge(a, b); continue; }
          const d = Math.sqrt(d2) || 0.01, o = m - d, wa = R[b.k] ** 2, wb = R[a.k] ** 2, q = o / d / (wa + wb);
          a.x -= dx * q * wa; a.y -= dy * q * wa; b.x += dx * q * wb; b.y += dy * q * wb;
        }
        for (const b of B) { const r = R[b.k]; if (b.x < L + r) b.x = L + r; if (b.x > RI - r) b.x = RI - r; if (b.y > FL - r) b.y = FL - r; }
      }
      B = B.filter((b) => !b.dead);
      for (const b of B) { const lim = (v) => Math.max(-900, Math.min(900, v)); b.vx = lim((b.x - b.px) / h) * 0.995; b.vy = lim((b.y - b.py) / h) * 0.999; }
    }
    for (const b of B) { b.age += dt; b.pop = Math.max(0, b.pop - dt * 4); b.hi = b.age > 1 && b.y - R[b.k] < TOP ? b.hi + dt : 0; if (b.hi > 1.6) { over = true; endT = 0; shake = 10; beep(110, 0.5, "sawtooth"); best("planetos", score); } }
  },
  draw() {
    g.fillStyle = "#20204a"; g.fillRect(L, TOP - 60, RI - L, FL - TOP + 60);
    const danger = B?.some((b) => b.hi > 0.3); g.strokeStyle = danger ? "#ff4d6d" : "#ffffff44"; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(L, TOP); g.lineTo(RI, TOP); g.stroke(); g.setLineDash([]);
    label(score, 200, 28, 34); label("Geriausias " + best("planetos", score), 30, 28, 13, "#fff9", "left"); label("Kita", 350, 14, 12, "#fff9"); circle(350, 36, R[nxt] * 0.55, C[nxt]);
    if (!over) { const x = clampX(cur); g.strokeStyle = "#ffffff22"; g.beginPath(); g.moveTo(x, 95); g.lineTo(x, FL); g.stroke(); if (wait <= 0) planet(x, 95, cur, 0); }
    for (const b of B) planet(b.x, b.y, b.k, b.pop);
    if (!B.length && !over) { label("Vienodos planetos susijungia", 200, 340, 20, "#fffc"); label("Slinkite ir paleiskite", 200, 370, 16, "#fff8"); }
    drawFx(); if (over) endCard(score, best("planetos", score));
  },
};
function merge(a, b) {
  b.dead = true; a.x = (a.x + b.x) / 2; a.y = (a.y + b.y) / 2; a.px = a.x; a.py = a.y; a.k++; a.pop = 1; a.age = 0; chain++; chainT = 0.9;
  const pts = ((a.k * (a.k + 1)) / 2) * chain; score += pts; burst(a.x, a.y, C[a.k], 10 + a.k * 3, 120 + a.k * 25); say(a.x, a.y, "+" + pts + (chain > 1 ? " x" + chain : ""), chain > 1 ? "#ffd166" : "#fff"); shake = Math.max(shake, a.k > 4 ? a.k : 0); beep(260 * 1.12 ** (a.k + chain), 0.14, "triangle");
}
function planet(x, y, k, pop) {
  const r = R[k] * (1 + pop * 0.12); circle(x, y, r, C[k]); circle(x - r * 0.3, y - r * 0.3, r * 0.3, "#ffffff55");
  if (k > 4) { g.strokeStyle = "#ffffff66"; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, r * 0.98, r * 0.25, -0.35, 0, 3.1416); g.stroke(); }
  g.fillStyle = "#0009"; g.beginPath(); g.arc(x - r * 0.25, y + r * 0.1, r * 0.09, 0, 7); g.arc(x + r * 0.25, y + r * 0.1, r * 0.09, 0, 7); g.fill();
}
reset(); requestAnimationFrame(frame);
