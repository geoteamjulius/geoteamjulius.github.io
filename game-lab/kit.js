// Shared by the three prototypes: canvas 400x700, pointer, sound, particles, best score.
const W = 400, H = 700, cv = document.querySelector("canvas"), g = cv.getContext("2d");
let muted = false; try { muted = localStorage["lab-muted"] === "1"; } catch {}
const mute = () => { muted = !muted; try { localStorage["lab-muted"] = muted ? "1" : ""; } catch {} };
let minFont = 0; // smallest text in screen pixels; a game sets it after loading
let S = 1, OX = 0, OY = 0, shake = 0, parts = [], texts = [], actx = null;
const rnd = (a, b) => a + Math.random() * (b - a), P = { x: 200, y: 350, down: false, sx: 0, sy: 0 };
function fit() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  cv.width = w * d; cv.height = h * d; S = Math.min(w / W, h / H) * d; OX = (w * d - W * S) / 2; OY = (h * d - H * S) / 2;
}
addEventListener("resize", fit); fit();
const sound = () => { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); };
const pos = (e) => { const d = cv.width / innerWidth; P.x = (e.clientX * d - OX) / S; P.y = (e.clientY * d - OY) / S; };
cv.addEventListener("pointerdown", (e) => { pos(e); P.down = true; P.sx = P.x; P.sy = P.y; sound(); game.press?.(); });
addEventListener("pointermove", pos);
addEventListener("pointerup", (e) => { if (!P.down) return; pos(e); P.down = false; game.release?.(); });
addEventListener("touchend", () => { if (actx && actx.state !== "running") actx.resume(); }); // iOS allows sound only from here, also after a call or another app
addEventListener("pointercancel", () => (P.down = false));
function beep(f, t = 0.08, type = "sine", v = 0.12) {
  if (!actx || muted) return; const o = actx.createOscillator(), a = actx.createGain(), n = actx.currentTime;
  o.type = type; o.frequency.value = f; a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(0.001, n + t); o.connect(a).connect(actx.destination); o.start(n); o.stop(n + t);
}
function burst(x, y, c, n = 12, v = 160) { for (let i = 0; i < n && parts.length < 400; i++) { const a = rnd(0, 6.283), s = rnd(0.3, 1) * v; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rnd(0.3, 0.7), c }); } }
const say = (x, y, s, c = "#fff") => texts.push({ x, y, s, c, t: 0.9 });
function circle(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
function label(s, x, y, size = 20, c = "#fff", al = "center") { size = Math.max(size, (minFont * cv.width) / innerWidth / S); g.font = `700 ${size}px system-ui,sans-serif`; g.fillStyle = c; g.textAlign = al; g.textBaseline = "middle"; g.fillText(s, x, y); }
const best = (k, v) => { let b = 0; try { b = +localStorage["lab-" + k] || 0; if (v > b) localStorage["lab-" + k] = v; } catch {} return Math.max(b, v || 0); };
function fx(dt) {
  shake = Math.max(0, shake - dt * 30);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; } parts = parts.filter((p) => p.t > 0);
  for (const p of texts) { p.y -= 40 * dt; p.t -= dt; } texts = texts.filter((p) => p.t > 0);
}
function drawFx() { for (const p of parts) { g.globalAlpha = Math.min(1, p.t * 2); circle(p.x, p.y, 3, p.c); } for (const p of texts) { g.globalAlpha = Math.min(1, p.t * 2); label(p.s, p.x, p.y, 18, p.c); } g.globalAlpha = 1; }
function endCard(score, b) { g.fillStyle = "#000b"; g.fillRect(-4000, -4000, 9000, 9000); label("Game over", 200, 270, 40); label("Score: " + score, 200, 330, 26); label("Best: " + b, 200, 370, 18, "#ffd166"); label("Tap to play again", 200, 440, 20, "#9be7ff"); }
let last = 0;
function frame(t) {
  const dt = Math.min(0.033, (t - last) / 1000 || 0); last = t; game.update(dt); fx(dt);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = game.bg; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(S, 0, 0, S, OX + rnd(-shake, shake) * S, OY + rnd(-shake, shake) * S); game.draw(); requestAnimationFrame(frame);
}
