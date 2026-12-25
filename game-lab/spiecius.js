// The ship always flies in the last direction given and shoots by itself.
// Level = 5 waves, the 5th is a boss. Killed enemies drop crystals = credits; the workshop sells upgrades at any moment.
// Weapons and credits are kept after dying; only the level starts over.
const TEST = /[?&]testas=1/.test(globalThis.location?.search || ""); // unlocks the paid items for trying out; nothing is sold here
const WAVES = 5, MAXW = 6, KEY = "lab-spiecius2";
const BG = ["#101820", "#1a1330", "#0d2420", "#2a1518", "#10203a", "#241d10"];
const WEAPONS = {
  gun: ["Cannon", "more and stronger shots"], rocket: ["Rockets", "find enemies on their own"], disc: ["Discs", "spin around you and cut"],
  bolt: ["Lightning", "jumps between enemies"], mine: ["Mines", "drop behind the ship"],
};
const NEXT = [12, 10, 18, 30, 46, 66]; // price of weapon step 1..6
const STATS = {
  pow: ["Power", "weapons +15%", (n) => 16 + 12 * n, 99, (m) => (m.pow += 0.15)], rate: ["Fire rate", "+10%", (n) => 18 + 16 * n, 6, (m) => (m.rate *= 0.9)],
  v: ["Engines", "fly faster", (n) => 10 + 10 * n, 5, (m) => (m.v += 14)], mag: ["Magnet", "pulls crystals from farther", (n) => 8 + 8 * n, 4, (m) => (m.mag *= 1.35)],
  max: ["Armor", "+1 heart", (n) => 22 + 18 * n, 5, (m) => { m.max++; m.hp++; }], fix: ["Repair", "+2 hearts", (n) => (10 + 2 * L) * (1 + n), 99, (m) => (m.hp = Math.min(m.max, m.hp + 2))],
};
const SUPER = { laser: ["Laser", "cuts everything ahead", 1000], hole: ["Black hole", "pulls enemies in", 1500] }; // price in credits; bought once, kept for good
const ITEMS = [...Object.keys(WEAPONS), ...Object.keys(STATS), ...Object.keys(SUPER), "ad"], AD = 60;
const TYPES = {
  norm: { r: 12, hp: 1.6, v: 62, c: "#ff5d8f" }, fast: { r: 9, hp: 0.9, v: 112, c: "#ffb703" }, tank: { r: 19, hp: 6, v: 44, c: "#b388eb", gems: 2 },
  shoot: { r: 13, hp: 2.2, v: 70, c: "#4cc9f0" }, split: { r: 17, hp: 3, v: 55, c: "#90be6d" }, dash: { r: 12, hp: 2.6, v: 60, c: "#f3722c" }, mini: { r: 8, hp: 0.8, v: 95, c: "#90be6d" },
};
// Ship looks: own drawings, half outlines mirrored over the axis (nose points right). Bought with points earned in play.
const SKINS = [
  { n: "Arrow", p: 0, f: "#ffb703", d: [["#06d6a0", [[15, 0], [-10, 10], [-5, 0]]]] },
  { n: "Old-timer", p: 150, f: "#cccccc", d: [["#9d0208", [[-14, 0], [-16, 7], [-11, 7], [-8, 0]]], ["#e63946", [[5, 0], [5, 17], [-2, 17], [-2, 0]]], ["#d00000", [[14, 0], [12, 3], [-14, 2], [-14, 0]]], ["#ffd166", [[17, 0], [17, 6], [15, 6], [15, 0]]]] },
  { n: "Paper plane", p: 300, f: "#8ecae6", d: [["#ffffff", [[17, 0], [-12, 13], [-8, 0]]], ["#b8c4d0", [[17, 0], [-12, 4], [-8, 0]]]] },
  { n: "Bee", p: 500, f: "#ffe066", d: [["#dff6ffcc", [[4, 3], [0, 17], [-9, 15], [-4, 3]]], ["#ffd60a", [[13, 0], [9, 6], [-9, 6], [-14, 0]]], ["#222222", [[5, 0], [5, 6], [1, 6], [1, 0]]], ["#222222", [[-4, 0], [-4, 6], [-8, 6], [-8, 0]]]] },
  { n: "Fighter", p: 800, f: "#4cc9f0", d: [["#577590", [[4, 0], [-9, 16], [-13, 16], [-10, 0]]], ["#90a8c0", [[19, 0], [6, 4], [-13, 5], [-13, 0]]], ["#003049", [[10, 0], [6, 2.5], [1, 0]]]] },
  { n: "Rocket", p: 1200, f: "#ff4d00", d: [["#e63946", [[-4, 3], [-14, 13], [-13, 3]]], ["#f1faee", [[9, 0], [8, 6], [-12, 6], [-12, 0]]], ["#e63946", [[19, 0], [8, 6], [8, 0]]], ["#4cc9f0", [[5, 0], [2, 3], [-1, 0]]]] },
  { n: "Dragon", p: 2000, f: "#80ff72", d: [["#7b2cbf", [[6, 0], [2, 19], [-3, 11], [-8, 17], [-8, 0]]], ["#c77dff", [[17, 0], [10, 5], [-6, 4], [-18, 0]]], ["#ffea00", [[12, 1], [10, 3.5], [8, 1.5]]]] },
  { n: "Golden", p: 3000, f: "#ff70d0", d: [["#b8860b", [[2, 0], [-8, 18], [-14, 18], [-9, 0]]], ["#ffd700", [[19, 0], [4, 5], [-6, 11], [-12, 0]]], ["#fff6c0", [[14, 0], [3, 2.5], [-4, 0]]]] },
  { n: "Phoenix", paid: 1, f: "#ffea00", d: [["#ff4800", [[6, 0], [0, 20], [-6, 14], [-10, 19], [-9, 0]]], ["#ff9e00", [[18, 0], [6, 6], [-8, 7], [-19, 0]]], ["#fff3b0", [[13, 0], [5, 2.5], [-3, 0]]]] },
  { n: "Neon", paid: 1, f: "#00f5d4", d: [["#f15bb5", [[18, 0], [-13, 16], [-7, 0]]], ["#14213d", [[13, 0], [-8, 11], [-5, 0]]], ["#00f5d4", [[9, 0], [-4, 4], [-2, 0]]]] },
  { n: "Comet", paid: 1, f: "#90e0ef", d: [["#0077b6", [[2, 0], [-4, 15], [-18, 18], [-9, 0]]], ["#caf0f8", [[17, 0], [12, 7], [2, 9], [-8, 5], [-12, 0]]], ["#0096c7", [[11, 0], [6, 4], [1, 0]]]] },
];
const SHOP = "lab-spiecius-parduotuve";
const bank = (() => { try { const b = JSON.parse(localStorage[SHOP]); if (Array.isArray(b.own) && SKINS[b.cur]) return b; } catch {} return { pts: 0, own: [0], cur: 0 }; })();
const saveBank = () => { try { localStorage[SHOP] = JSON.stringify(SKINS[bank.cur].paid ? { ...bank, cur: 0 } : bank); } catch {} };
function ship(k, x, y, a, z, fire) {
  const q = SKINS[k]; g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z);
  if (fire) { g.fillStyle = q.f; g.beginPath(); g.moveTo(-8, -4); g.lineTo(-rnd(17, 26), 0); g.lineTo(-8, 4); g.fill(); }
  for (const [c, h] of q.d) { g.fillStyle = c; for (const m of [1, -1]) { g.beginPath(); h.forEach((p, i) => (i ? g.lineTo(p[0], p[1] * m) : g.moveTo(p[0], p[1] * m))); g.fill(); } }
  g.restore();
}
const cell = (i) => [30 + (i % 2) * 175, 212 + Math.floor(i / 2) * 66];
function shop() { ui = { title: "Ships", sub: "", btns: [], t: 0, shop: true, back: ui }; P.down = false; }
function tapShop() {
  if (P.y > 612 && P.y < 666) { ui = ui.back; ui.t = 0; return; }
  const i = SKINS.findIndex((_, k) => { const [x, y] = cell(k); return P.x > x && P.x < x + 165 && P.y > y && P.y < y + 60; }); if (i < 0) return;
  if (SKINS[i].paid && !TEST) { ui.sub = "Premium – not on sale yet"; return; }
  if (SKINS[i].paid) { bank.cur = i; ui.sub = "Trying: " + SKINS[i].n; return; }
  if (!bank.own.includes(i)) { if (bank.pts < SKINS[i].p) { ui.sub = `${SKINS[i].p - bank.pts} more points needed`; beep(140, 0.15, "sawtooth"); return; } bank.pts -= SKINS[i].p; bank.own.push(i); ui.sub = "Bought: " + SKINS[i].n; [0, 1, 2].forEach((k) => setTimeout(() => beep(520 * 1.25 ** k, 0.12, "triangle"), k * 80)); } else { ui.sub = "Selected: " + SKINS[i].n; beep(700, 0.1, "triangle"); }
  bank.cur = i; saveBank();
}
function menu() {
  const go = [L > 1 ? "Continue: level " + L : "Play", "the better you play, the tougher they get", again];
  show("Swarm Pilot", "", L > 1 ? [go, WORK, LOOKS, RESET] : [go, LOOKS]);
}
const BOSSES = [["Star", "#ff4d6d"], ["Mother", "#c77dff"], ["Ram", "#ff9f1c"]];
let me, L, wave, left, total, hits, spawn, E, shots, eb, mines, gems, bolts, t, kills, ui, banner, cam, start, turn, mouse = false, K = {};

const fresh = () => ({ hp: 5, max: 5, v: 150, rate: 1, pow: 1, mag: 80, cr: 0, h: 1, s: {}, w: { gun: 1 } });
const copy = (o) => JSON.parse(JSON.stringify(o));
const load = () => { try { const s = JSON.parse(localStorage[KEY]); if (!(s.L > 0 && s.me.w)) return null; const m = s.me; m.cr ??= m.xp || 0; m.h ??= 1; m.s ??= { pow: Math.round((m.pow - 1) / 0.15), rate: Math.round(Math.log(m.rate) / Math.log(0.9)), v: Math.round((m.v - 150) / 14), mag: Math.round(Math.log(m.mag / 80) / Math.log(1.35)), max: m.max - 5 }; return s; } catch { return null; } };
const save = () => { try { localStorage[KEY] = JSON.stringify({ L, me: start }); } catch {} };
const strip = () => { const { hp, max, v, rate, pow, mag, cr, h, s, w } = me; return copy({ hp, max, v, rate, pow, mag, cr, h, s, w }); };
const keep = () => { start = strip(); save(); };
// Danger: shown to the player. Clean waves raise it, dying lowers it. It never looks at credits, ads or purchases.
const heat = (d) => (me.h = Math.max(0.7, Math.min(5, me.h * d)));
const strength = () => { const n = (L - 1) * WAVES + wave - 1; return (1.3 + n * 0.3 + n * n * 0.034) * me.h; };

function begin(level, m) {
  L = level; start = copy(m); me = { ...copy(m), laser: me?.laser || bank.sup?.laser, hole: me?.hole || bank.sup?.hole, x: 0, y: 0, a: -1.57, inv: 1.5, cd: {} }; me.hp = me.max; me.s.fix = 0; turn = me.a;
  E = []; shots = []; eb = []; mines = []; gems = []; bolts = []; parts = []; texts = []; t = 0; kills = 0; ui = null; cam = [-200, -350]; game.bg = BG[(L - 1) % BG.length]; save(); best("spiecius-lygis", L); nextWave(1);
}
function nextWave(n) {
  saveBank(); if (n > 1) keep();
  wave = n; const boss = n === WAVES; hits = 0; left = Math.round((boss ? 14 + L * 4 : 18 + n * 6 + Math.min(70, L * 6)) * Math.min(1.5, 0.7 + me.h * 0.3)); spawn = 1.2; total = left + (boss ? 1 : 0);
  banner = { s: boss ? "BOSS: " + BOSSES[(L - 1) % 3][0] : `Level ${L} · wave ${n}/${WAVES}`, c: boss ? "#ff4d6d" : "#ffd166", t: 2 };
  if (boss) { const k = (L - 1) % 3; put({ r: 40, hp: 48, v: 100, c: BOSSES[k][1], gems: 12 }, { boss: k + 1, cd: 2 }); shake = 8; beep(80, 0.6, "sawtooth"); } else beep(520, 0.15, "triangle");
}
function put(T, extra, x, y) {
  const a = rnd(0, 6.283), s = strength(), e = { ...T, x: x ?? me.x + Math.cos(a) * 500, y: y ?? me.y + Math.sin(a) * 500, fl: 0, cd: rnd(1, 3), ...extra };
  e.hp *= s; e.full = e.hp; e.v *= 1 + Math.min(0.6, 0.15 + (L - 1) * 0.06); E.push(e);
}
function pickType() {
  const pool = ["norm", "norm", "norm", "fast"]; if (L > 1 || wave > 1) pool.push("fast", "tank"); if (L > 1 || wave > 2) pool.push("shoot"); if (L > 1) pool.push("split", "split"); if (L > 2) pool.push("dash", "dash", "tank", "shoot");
  return pool[Math.floor(Math.random() * pool.length)];
}
function hit(e, d) {
  if (e.dead) return; e.hp -= d; e.fl = 0.08; if (e.hp > 0) return; e.dead = true; kills++; bank.pts += e.boss ? 20 + L * 10 : 1;
  burst(e.x, e.y, e.c, e.boss ? 60 : 9, e.boss ? 300 : 150); beep(e.boss ? 90 : rnd(150, 210), e.boss ? 0.5 : 0.06, "square", 0.05);
  for (let i = 0; i < (e.gems || 1); i++) gems.push({ x: e.x + rnd(-1, 1) * e.r * 0.7, y: e.y + rnd(-1, 1) * e.r * 0.7 });
  if (e.r === 17) for (const s of [-10, 10]) put(TYPES.mini, {}, e.x + s, e.y); if (e.boss) { shake = 14; eb = []; left = 0; }
}
function blast(x, y, r, d) { burst(x, y, "#ffb703", 14, r * 3.5); beep(110, 0.12, "sawtooth", 0.05); for (const e of E.slice()) if (Math.hypot(e.x - x, e.y - y) < r + e.r) hit(e, d); }
function near(x, y, max, skip) { let b = null, bd = max; for (const e of E) { if (e.dead || skip?.has(e)) continue; const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d < bd) { bd = d; b = e; } } return b; }
function hurt() {
  if (me.inv > 0) return; me.hp--; hits++; me.inv = 1.1; shake = 9; beep(140, 0.25, "sawtooth"); burst(me.x, me.y, "#fff", 14); if (me.hp > 0) return;
  heat(0.82); shake = 14; saveBank(); keep(); burst(me.x, me.y, "#06d6a0", 40, 280);
  show("Ship destroyed", `Level ${L}, wave ${wave}/${WAVES}. You keep weapons and credits`, [["Try the level again", "from wave 1", again], WORK, LOOKS, RESET]);
}
function show(title, sub, btns) { ui = { title, sub, btns, t: 0 }; P.down = false; }
const again = () => begin(L, strip());
const WORK = ["Workshop", "upgrades for credits", workshop], LOOKS = ["Ships", "new looks for points", shop], RESET = ["Start over", "from level 1, keep ships and superweapons", () => begin(1, fresh())];
function cleared() { me.hp = me.max; L++; keep(); show(`Level ${L - 1} cleared!`, "Enemies get tougher from here", [["Go to level " + L, "", again], WORK, LOOKS]); [0, 1, 2, 3].forEach((i) => setTimeout(() => beep(440 * 1.25 ** i, 0.14, "triangle"), i * 90)); }

// Workshop: opens at any moment, the game waits meanwhile.
const level = (k) => (WEAPONS[k] ? me.w[k] : me.s[k]) || 0, full = (k) => SUPER[k] ? !!me[k] : level(k) >= (WEAPONS[k] ? MAXW : STATS[k][3]) || (k === "fix" && me.hp >= me.max);
const price = (k) => (SUPER[k] ? SUPER[k][2] : WEAPONS[k] ? NEXT[level(k)] : STATS[k][2](level(k))), canBuy = (k) => !full(k) && me.cr >= price(k);
function workshop() { ui = { title: "Workshop", sub: "", btns: [], t: 0, work: true, back: ui }; P.down = false; }
function buy(k) {
  if (full(k)) return false; if (!canBuy(k)) { if (ui) ui.sub = `${price(k) - me.cr} more credits needed`; beep(140, 0.15, "sawtooth"); return false; }
  me.cr -= price(k); if (SUPER[k]) { me[k] = true; bank.sup = { ...bank.sup, [k]: true }; saveBank(); } else if (WEAPONS[k]) me.w[k] = level(k) + 1; else { me.s[k] = level(k) + 1; STATS[k][4](me); } keep(); beep(700, 0.12, "triangle"); if (ui) ui.sub = ""; return true;
}
const spot = (i) => [22 + (i % 2) * 181, 208 + Math.floor(i / 2) * 60];
function tapWork() {
  if (P.y > 630 && P.y < 684) { ui = ui.back; if (ui) ui.t = 0; return; }
  const k = ITEMS.find((_, i) => { const [x, y] = spot(i); return P.x > x && P.x < x + 175 && P.y > y && P.y < y + 55; });
  if (SUPER[k] && TEST) { me[k] = !me[k]; ui.sub = SUPER[k][0] + (me[k] ? " on for testing" : " off"); return; }
  if (k === "ad") { if (me.ad) return; me.ad = true; me.cr += AD; ui.sub = `+${AD} credits (test version, no ad)`; keep(); beep(880, 0.15, "triangle"); return; } if (k) buy(k);
}
const onButton = () => P.x > 262 && P.x < 392 && P.y > 632 && P.y < 692;
function choose(i) { const b = ui?.btns[i]; if (!b || ui.t < 0.35) return; if (b[2] === shop || b[2] === workshop) { b[2](); return; } ui = null; beep(700, 0.15, "triangle"); b[2](); }

function fire(dt) {
  const w = me.w, ready = (k, every) => { if (!w[k]) return false; me.cd[k] = (me.cd[k] ?? 0.5) - dt; if (me.cd[k] > 0) return false; me.cd[k] = every * me.rate; return true; };
  const p = me.pow, miss = (k) => (me.cd[k] = 0.1);
  if (ready("gun", 0.55)) { const b = near(me.x, me.y, 330); if (!b) miss("gun"); else { const n = 1 + Math.floor(w.gun / 2), a0 = Math.atan2(b.y - me.y, b.x - me.x); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.15; shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 460, vy: Math.sin(a) * 460, t: 0.9, d: (0.8 + 0.3 * w.gun) * p, p: Math.floor(w.gun / 3), s: new Set() }); } beep(620, 0.03, "square", 0.025); } }
  if (ready("rocket", 2.4 - 0.15 * w.rocket)) { if (!near(me.x, me.y, 420)) miss("rocket"); else for (let i = 0; i < 1 + Math.floor(w.rocket / 2); i++) { const a = me.a + rnd(-1.2, 1.2); shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, t: 2.6, d: (2 + w.rocket) * p, rocket: 40 + 6 * w.rocket, s: new Set() }); } }
  if (ready("bolt", 1.8 - 0.12 * w.bolt)) { let x = me.x, y = me.y, r = 240; const s = new Set(), pts = [[x, y]]; for (let i = 0; i < 2 + w.bolt; i++) { const e = near(x, y, r, s); if (!e) break; s.add(e); x = e.x; y = e.y; r = 130; pts.push([x, y]); hit(e, (1 + 0.5 * w.bolt) * p); } if (s.size) { bolts.push({ pts, t: 0.18 }); beep(1200, 0.05, "sawtooth", 0.03); } else miss("bolt"); }
  if (ready("mine", 1.7 - 0.13 * w.mine)) mines.push({ x: me.x, y: me.y, t: 9, d: (3 + 1.3 * w.mine) * p, r: 48 + 6 * w.mine });
}
function superFire(dt) {
  if (me.laser) { me.cd.l = (me.cd.l ?? 1) - dt; if (me.cd.l < 0) me.cd.l = 3.2; if (me.cd.l > 2.2) { const c = Math.cos(me.a), q = Math.sin(me.a); for (const e of E) { const dx = e.x - me.x, dy = e.y - me.y, f = dx * c + dy * q; if (f > 0 && f < 420 && Math.abs(dx * q - dy * c) < e.r + 9) hit(e, 16 * me.pow * Math.sqrt(strength()) * dt); } } }
  if (me.hole) { me.cd.h = (me.cd.h ?? 2) - dt; if (me.cd.h < 0) { me.cd.h = 7; const e = near(me.x, me.y, 300); me.pit = { x: e ? e.x : me.x, y: e ? e.y : me.y, t: 2.5 }; }
    if (me.pit?.t > 0) { me.pit.t -= dt; for (const e of E) { const dx = me.pit.x - e.x, dy = me.pit.y - e.y, d = Math.hypot(dx, dy) || 1; if (d < 170) { if (!e.boss) { const k = Math.min(d, 190 * dt) / d; e.x += dx * k; e.y += dy * k; } if (d < 60) hit(e, 6 * me.pow * Math.sqrt(strength()) * dt); } } } }
}
const discs = () => { const n = me.w.disc ? 1 + Math.floor(me.w.disc / 2) : 0; return Array.from({ length: n }, (_, i) => { const a = t * 3.2 + (i * 6.283) / n; return [me.x + Math.cos(a) * 66, me.y + Math.sin(a) * 66]; }); };

const game = {
  bg: BG[0],
  press() { if (!ui && onButton()) workshop(); },
  release() { if (!ui || ui.t < 0.35) return; if (ui.work) { tapWork(); return; } if (ui.shop) { tapShop(); return; } const i = Math.floor((P.y - 250) / 95); if (P.x > 40 && P.x < 360 && i >= 0) choose(i); },
  update(dt) {
    if (ui) { ui.t += dt; return; } t += dt; me.inv -= dt; banner.t -= dt;
    // Direction: drag (touch), cursor (mouse) or keys. Nothing pressed = keep flying the same way.
    const kx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), ky = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0);
    if (kx || ky) { turn = Math.atan2(ky, kx); mouse = false; } else if (mouse) { if (Math.hypot(P.x - 200, P.y - 350) > 25) turn = Math.atan2(P.y - 350, P.x - 200); }
    else if (P.down) { const dx = P.x - P.sx, dy = P.y - P.sy, d = Math.hypot(dx, dy); if (d > 10) turn = Math.atan2(dy, dx); if (d > 45) { P.sx = P.x - (dx / d) * 45; P.sy = P.y - (dy / d) * 45; } }
    let da = ((turn - me.a + 9.4248) % 6.2832) - 3.1416; if (da < -3.1416) da += 6.2832; me.a += Math.max(-9 * dt, Math.min(9 * dt, da));
    me.x += Math.cos(me.a) * me.v * dt; me.y += Math.sin(me.a) * me.v * dt;

    spawn -= dt; if (left > 0 && spawn < 0 && E.length < 120) { spawn = Math.max(0.13, 0.62 - L * 0.05 - wave * 0.04); left--; put(TYPES[pickType()]); }
    const ds = discs();
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.dead) continue; let dx = me.x - e.x, dy = me.y - e.y, d = Math.hypot(dx, dy) || 1; e.fl -= dt; e.cd -= dt;
      if (d > 640) { const a = me.a + rnd(-0.9, 0.9); e.x = me.x + Math.cos(a) * 500; e.y = me.y + Math.sin(a) * 500; continue; }
      let v = e.v, dir = 1;
      if (e.c === TYPES.shoot.c) { if (d < 200) dir = -0.4; if (e.cd < 0 && d < 380) { e.cd = 2.8; aim(e, 0, 165); } }
      if (e.c === TYPES.dash.c || e.boss === 3) { if (e.cd < 0) { e.cd = e.boss ? 2.6 : 3; e.da = [dx / d, dy / d]; } const q = e.boss ? 2.6 - e.cd : 3 - e.cd; if (e.da && q < 0.45) { v = 0; e.fl = 0.03; } else if (e.da && q < 1.15) { e.x += e.da[0] * 330 * dt; e.y += e.da[1] * 330 * dt; v = 0; } }
      if (e.boss === 1 && e.cd < 0) { e.cd = 2.4; const n = Math.min(18, 9 + L); for (let k = 0; k < n; k++) aim(e, (k * 6.283) / n, 130); beep(200, 0.15, "square", 0.06); }
      if (e.boss === 2 && e.cd < 0) { e.cd = 3; for (let k = 0; k < 3; k++) put(TYPES.mini, {}, e.x + rnd(-40, 40), e.y + rnd(-40, 40)); aim(e, 0, 170); aim(e, 0.3, 170); aim(e, -0.3, 170); }
      e.x += (dx / d) * v * dir * dt; e.y += (dy / d) * v * dir * dt;
      for (let j = i + 1; j < E.length; j++) { const o = E[j], ox = o.x - e.x, oy = o.y - e.y, m = (e.r + o.r) * 0.85; if (Math.abs(ox) < m && Math.abs(oy) < m) { const q = Math.hypot(ox, oy) || 1; if (q < m) { const s = (m - q) / q / 2; if (!e.boss) { e.x -= ox * s; e.y -= oy * s; } if (!o.boss) { o.x += ox * s; o.y += oy * s; } } } }
      if (d < e.r + 9) { hurt(); if (ui) return; }
      for (const q of ds) if (e.fl <= 0 && Math.hypot(q[0] - e.x, q[1] - e.y) < e.r + 11) hit(e, (0.7 + 0.4 * me.w.disc) * me.pow);
    }
    fire(dt); superFire(dt);
    for (const s of shots) {
      if (s.rocket) { const e = near(s.x, s.y, 500); if (e) { const a = Math.atan2(e.y - s.y, e.x - s.x), k = Math.min(1, dt * 7); s.vx += (Math.cos(a) * 340 - s.vx) * k; s.vy += (Math.sin(a) * 340 - s.vy) * k; } }
      s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
      for (const e of E) if (!e.dead && !s.s.has(e) && Math.abs(e.x - s.x) < e.r + 5 && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 5) { if (s.rocket) { blast(s.x, s.y, s.rocket, s.d); s.t = 0; break; } s.s.add(e); hit(e, s.d); if (s.p-- <= 0) { s.t = 0; break; } }
    }
    for (const m of mines) { m.t -= dt; if (near(m.x, m.y, 14)) { m.t = 0; blast(m.x, m.y, m.r, m.d); } }
    for (const b of eb) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; if (Math.hypot(b.x - me.x, b.y - me.y) < 13) { b.t = 0; hurt(); if (ui) return; } }
    for (const b of bolts) b.t -= dt;
    const live = (a) => a.filter((s) => s.t > 0); shots = live(shots); mines = live(mines); eb = live(eb); bolts = live(bolts); E = E.filter((e) => !e.dead);
    const done = left <= 0 && !E.length;
    for (const q of gems) { const dx = me.x - q.x, dy = me.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < me.mag || done) { const v = Math.min(d, (done ? 900 : 360) * dt); q.x += (dx / d) * v; q.y += (dy / d) * v; } if (d < 18) { q.got = true; me.cr++; beep(880, 0.04, "sine", 0.05); } }
    gems = gems.filter((q) => !q.got); if (gems.length > 250) me.cr += gems.splice(0, gems.length - 250).length; cam = [me.x - 200, me.y - 350];
    if (done && !gems.length) { heat(hits === 0 ? 1.14 : hits === 1 ? 1.08 : hits === 2 ? 1 : 0.95); if (wave === WAVES) cleared(); else { if (wave % 2 === 0) me.hp = Math.min(me.max, me.hp + 1); nextWave(wave + 1); } }
  },
  draw() {
    g.save(); g.translate(-cam[0], -cam[1]); g.strokeStyle = "#ffffff12"; g.lineWidth = 1; g.beginPath(); const x0 = Math.floor((cam[0] - 200) / 50) * 50, y0 = Math.floor((cam[1] - 300) / 50) * 50; for (let i = 0; i < 28; i++) { g.moveTo(x0 + i * 50, y0); g.lineTo(x0 + i * 50, y0 + 1350); g.moveTo(x0, y0 + i * 50); g.lineTo(x0 + 1350, y0 + i * 50); } g.stroke();
    for (const q of gems) { g.fillStyle = "#4cc9f0"; g.save(); g.translate(q.x, q.y); g.rotate(0.785); g.fillRect(-4, -4, 8, 8); g.restore(); }
    for (const m of mines) { g.fillStyle = "#2ec4b6"; g.fillRect(m.x - 7, m.y - 7, 14, 14); circle(m.x, m.y, 3, Math.floor(m.t * 5) % 2 ? "#fff" : "#054"); }
    for (const e of E) { circle(e.x, e.y, e.r, e.fl > 0 && !e.boss ? "#fff" : e.c); if (e.boss && e.fl > 0) circle(e.x, e.y, e.r, "#ffffff40"); const a = Math.atan2(me.y - e.y, me.x - e.x); for (const s of [-0.45, 0.45]) circle(e.x + Math.cos(a + s) * e.r * 0.55, e.y + Math.sin(a + s) * e.r * 0.55, e.r * 0.17, "#000b"); }
    if (me.pit?.t > 0) { for (const [q, c] of [[60, "#7209b733"], [34, "#7209b7aa"], [20, "#000"]]) circle(me.pit.x, me.pit.y, q + Math.sin(t * 9) * 3, c); }
    if (me.laser && me.cd.l > 2.2) for (const [w, c] of [[16, "#ff006e55"], [5, "#fff"]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(me.x, me.y); g.lineTo(me.x + Math.cos(me.a) * 420, me.y + Math.sin(me.a) * 420); g.stroke(); }
    for (const s of shots) circle(s.x, s.y, s.rocket ? 6 : 4, s.rocket ? "#ff7b54" : "#ffe066");
    for (const b of eb) { circle(b.x, b.y, 7, "#ff4d6d"); circle(b.x, b.y, 3, "#fff"); }
    for (const q of discs()) circle(q[0], q[1], 10, "#9be7ff");
    g.strokeStyle = "#bde0fe"; g.lineWidth = 3; for (const b of bolts) { g.beginPath(); b.pts.forEach((p, i) => (i ? (g.lineTo((p[0] + b.pts[i - 1][0]) / 2 + rnd(-9, 9), (p[1] + b.pts[i - 1][1]) / 2 + rnd(-9, 9)), g.lineTo(p[0], p[1])) : g.moveTo(p[0], p[1]))); g.stroke(); }
    if (me.hp > 0 && (me.inv <= 0 || Math.floor(me.inv * 12) % 2)) ship(bank.cur, me.x, me.y, me.a, 1, !ui);
    drawFx(); g.restore(); g.fillStyle = "#070b0f"; g.fillRect(-4000, -4000, 3850, 9000); g.fillRect(550, -4000, 4000, 9000);
    if (P.down && !mouse && !ui) { g.globalAlpha = 0.25; circle(P.sx, P.sy, 40, "#fff"); circle(P.x, P.y, 16, "#fff"); g.globalAlpha = 1; }
    const bar = (y, q, c) => { g.fillStyle = "#ffffff22"; g.fillRect(20, y, 360, 8); g.fillStyle = c; g.fillRect(20, y, 360 * Math.max(0, Math.min(1, q)), 8); }; bar(12, 1 - (left + E.length) / total, "#4cc9f0"); label("Danger ×" + me.h.toFixed(1), 380, 64, 12, me.h > 1.5 ? "#ff9f1c" : "#fff9", "right");
    label("♥".repeat(Math.max(0, me.hp)), 20, 40, me.max > 7 ? 15 : 19, "#ff5d8f", "left"); label(`Level ${L} · ${wave}/${WAVES}`, 380, 40, 18, "#fff", "right");
    label("◆ " + me.cr, 225, 40, 17, "#4cc9f0"); label(Object.keys(me.w).map((k) => WEAPONS[k][0][0] + me.w[k]).join(" · "), 20, 64, 10, "#fff9", "left");
    const boss = E.find((e) => e.boss); if (boss) bar(80, boss.hp / boss.full, "#ff4d6d");
    if (banner.t > 0 && !ui) { g.globalAlpha = Math.min(1, banner.t); label(banner.s, 200, 200, 28, banner.c); g.globalAlpha = 1; }
    if (L === 1 && wave === 1 && t < 7 && !ui) { label("The ship flies by itself – you steer", 200, 560, 16, "#fffc"); label("Swipe, move the mouse or use arrow keys", 200, 585, 16, "#fffc"); }
    if (!ui) {
      const can = ITEMS.some((k) => k !== "ad" && k !== "fix" && canBuy(k)); g.globalAlpha = can ? 1 : 0.45; g.fillStyle = can ? "#1b6b52" : "#1d3557"; g.beginPath(); g.roundRect(268, 638, 118, 48, 12); g.fill();
      if (can) { g.strokeStyle = Math.floor(t * 3) % 2 ? "#ffd166" : "#fff"; g.lineWidth = 2; g.stroke(); } label("Workshop", 327, 654, 16); label("◆ " + me.cr, 327, 674, 13, "#9be7ff"); g.globalAlpha = 1;
    }
    if (ui) { g.fillStyle = "#000b"; g.fillRect(-4000, -4000, 9000, 9000); label(ui.title, 200, 175, 28, "#ffd166"); label(ui.sub || (ui.work ? "Your credits: ◆ " + me.cr : "Your points: ★ " + bank.pts), 200, ui.shop || ui.work ? 197 : 212, 16, "#fffc");
      if (ui.work) {
        ITEMS.forEach((k, i) => {
          const [x, y] = spot(i);
          if (!WEAPONS[k] && !STATS[k]) {
            const ad = k === "ad", off = ad && me.ad; g.globalAlpha = off ? 0.5 : 1; g.fillStyle = ad ? "#7a4b00" : me[k] ? "#5a189a" : canBuy(k) ? "#1b6b52" : "#3c1053"; g.beginPath(); g.roundRect(x, y, 175, 55, 10); g.fill();
            label(ad ? `+${AD} credits` : SUPER[k][0], x + 10, y + 14, 15, "#fff", "left"); label(ad ? "for watching an ad" : SUPER[k][1], x + 10, y + 30, 11, "#e0c3fc", "left"); label(ad ? (off ? "again on your next try" : "test version: no ad") : TEST ? (me[k] ? "on" : "try it") : me[k] ? "yours for good" : "◆ " + price(k), x + 10, y + 45, 12, "#ffd166", "left"); g.globalAlpha = 1; return;
          }
          const W0 = WEAPONS[k], f = full(k), n = level(k); g.fillStyle = canBuy(k) ? "#1b6b52" : "#1d3557"; g.globalAlpha = f ? 0.5 : 1; g.beginPath(); g.roundRect(x, y, 175, 55, 10); g.fill();
          label((W0 || STATS[k])[0], x + 10, y + 14, 15, "#fff", "left"); label(W0 ? (n ? "level " + n + "/" + MAXW : "new weapon") : STATS[k][1], x + 10, y + 30, 11, "#9be7ff", "left");
          label(f ? (k === "fix" ? "full health" : "maxed out") : "◆ " + price(k), x + 10, y + 45, 13, canBuy(k) ? "#ffd166" : "#fff9", "left"); g.globalAlpha = 1;
        });
        g.fillStyle = "#33415c"; g.beginPath(); g.roundRect(100, 632, 200, 50, 12); g.fill(); label(ui.back ? "Back" : "Keep flying", 200, 657, 18);
      }
      if (ui.shop) {
        SKINS.forEach((q, i) => { const [x, y] = cell(i), own = bank.own.includes(i), cur = bank.cur === i; g.fillStyle = cur ? "#1b6b52" : "#1d3557"; g.beginPath(); g.roundRect(x, y, 165, 60, 12); g.fill(); ship(i, x + 34, y + 30, -1.57, 1.25, cur); label(q.n, x + 113, y + 20, 14); label(cur ? "Flying" : q.paid ? (TEST ? "Try" : "Premium") : own ? "Select" : "★ " + q.p, x + 113, y + 42, 13, q.paid ? "#c77dff" : own ? "#9be7ff" : bank.pts >= q.p ? "#ffd166" : "#fff7"); });
        g.fillStyle = "#33415c"; g.beginPath(); g.roundRect(100, 614, 200, 48, 12); g.fill(); label("Back", 200, 638, 18);
      }
      ui.btns.forEach((u, i) => { g.fillStyle = "#1d3557"; g.beginPath(); g.roundRect(40, 252 + i * 95, 320, 86, 14); g.fill(); label(u[0], 200, 282 + i * 95, 21); label(u[1], 200, 312 + i * 95, 14, "#9be7ff"); }); }
  },
};
function aim(e, off, v) { const a = Math.atan2(me.y - e.y, me.x - e.x) + off; eb.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 4 }); }
addEventListener("pointermove", (e) => (mouse = e.pointerType === "mouse")); addEventListener("pointerdown", (e) => (mouse = e.pointerType === "mouse"));
addEventListener("keydown", (e) => { K[e.code] = true; if (/^Digit[1-4]$/.test(e.code)) choose(e.code[5] - 1); if ((e.code === "Space" || e.code === "KeyE") && !e.repeat) { if (!ui) workshop(); else if (ui.work) { ui = ui.back; if (ui) ui.t = 0; } } }); addEventListener("keyup", (e) => (K[e.code] = false)); addEventListener("blur", () => (K = {}));
const old = load(); begin(old ? old.L : 1, old ? old.me : fresh()); menu();
requestAnimationFrame(frame);
