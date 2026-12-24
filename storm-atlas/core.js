// „Audros“: žemėlapio grafas, audros kai kuriuose regionuose, skaičius – kiek audrų kaimynuose. Generatorius priima tik be spėjimo išsprendžiamus lygius.
(function (root) {
  "use strict";
  const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Žinios: open – Map(regionas → skaičius), marks – Set(įrodytos audros). Grąžina {safe, storm, level}: kas šiuo metu įrodoma.
  function deduce(nb, open, storms, total) {
    const cons = []; let known = storms.size;
    open.forEach((k, i) => { const u = nb[i].filter((j) => !open.has(j) && !storms.has(j)); if (u.length) cons.push([u, k - nb[i].filter((j) => storms.has(j)).length]); });
    const rest = []; for (let i = 0; i < nb.length; i++) if (!open.has(i) && !storms.has(i)) rest.push(i);
    const out = (safe, storm, level) => ({ safe: [...new Set(safe)], storm: [...new Set(storm)], level });
    let S = [], T = []; for (const [u, k] of cons) { if (k === 0) S.push(...u); if (k === u.length) T.push(...u); }
    if (S.length || T.length) return out(S, T, 1);
    if (total - known === 0) return out(rest, [], 1); if (total - known === rest.length) return out([], rest, 1);
    for (const [a, ka] of cons) for (const [b, kb] of cons) { // skirtumas: a \\ b visos audros ↔ b \\ a visi saugūs
      if (a === b) continue; const A = a.filter((x) => !b.includes(x)), B = b.filter((x) => !a.includes(x)); if (A.length === a.length) continue;
      if (ka - kb === A.length) { S.push(...B); T.push(...A); }
    }
    if (S.length || T.length) return out(S, T, 2);
    // Visi galimi išdėstymai kiekvienoje susijusioje dalyje, tada bendras audrų skaičius.
    const front = [...new Set(cons.flatMap((c) => c[0]))], comp = new Map(); const find = (x) => { while (comp.get(x) !== x) x = comp.get(x); return x; };
    front.forEach((x) => comp.set(x, x)); cons.forEach(([u]) => u.forEach((x) => comp.set(find(x), find(u[0]))));
    const groups = {}; front.forEach((x) => (groups[find(x)] ||= []).push(x));
    const parts = []; let budget = 60000;
    for (const key in groups) {
      const v = groups[key], cs = cons.filter((c) => find(c[0][0]) === +key).map(([u, k]) => ({ u: u.map((x) => v.indexOf(x)), k })), by = v.map((_, i) => cs.filter((c) => c.u.includes(i))), val = Array(v.length).fill(-1), byN = {};
      const go = (i) => {
        if (--budget < 0) return;
        if (i === v.length) { const n = val.reduce((a, b) => a + b, 0), q = (byN[n] ||= { n: 0, c: Array(v.length).fill(0) }); q.n++; val.forEach((z, j) => (q.c[j] += z)); return; }
        for (const z of [0, 1]) { val[i] = z; if (by[i].every((c) => { let s = 0, e = 0; for (const j of c.u) val[j] < 0 ? e++ : (s += val[j]); return s <= c.k && s + e >= c.k; })) go(i + 1); val[i] = -1; }
      };
      go(0); if (budget < 0) return out([], [], 9); parts.push({ v, byN });
    }
    const inner = rest.length - front.length, left = total - known; let sums = [new Set([0])]; for (const p of parts) { const s = new Set(); for (const a of sums[sums.length - 1]) for (const n in p.byN) s.add(a + +n); sums.push(s); }
    const fits = (n) => left - n >= 0 && left - n <= inner;
    parts.forEach((p, pi) => {
      let others = new Set([0]); parts.forEach((q, qi) => { if (qi === pi) return; const s = new Set(); for (const a of others) for (const n in q.byN) s.add(a + +n); others = s; });
      let tot = 0; const c = Array(p.v.length).fill(0); for (const n in p.byN) if ([...others].some((o) => fits(o + +n))) { tot += p.byN[n].n; p.byN[n].c.forEach((z, j) => (c[j] += z)); }
      c.forEach((z, j) => { if (z === 0) S.push(p.v[j]); else if (z === tot) T.push(p.v[j]); });
    });
    if (inner) { const ok = [...sums[sums.length - 1]].filter(fits), F = new Set(front), I = rest.filter((x) => !F.has(x)); if (ok.length && ok.every((n) => left - n === 0)) S.push(...I); if (ok.length && ok.every((n) => left - n === inner)) T.push(...I); }
    return out(S, T, 3);
  }
  const count = (nb, st, i) => nb[i].filter((j) => st.has(j)).length;
  function spread(nb, st, open, i) { const q = [i]; while (q.length) { const x = q.pop(); if (open.has(x) || st.has(x)) continue; const k = count(nb, st, x); open.set(x, k); if (!k) q.push(...nb[x]); } }
  function solve(nb, st, start) {
    const open = new Map(), marks = new Set(), used = [0, 0, 0, 0]; spread(nb, st, open, start);
    while (open.size < nb.length - st.size) { const d = deduce(nb, open, marks, st.size); if (!d.safe.length && !d.storm.length) return null; used[d.level]++; d.storm.forEach((i) => marks.add(i)); d.safe.forEach((i) => spread(nb, st, open, i)); }
    return used;
  }
  // max – sunkiausia leistina taisyklė; min – bent kartą reikalinga taisyklė.
  function make(nb, n, seed, max = 3, min = 1, tries = 4000) {
    const r = rng(seed), ids = nb.map((_, i) => i), deg = ids.slice().sort((a, b) => nb[b].length - nb[a].length);
    for (let t = 0; t < tries; t++) {
      const start = deg[Math.floor(r() * Math.max(1, deg.length / 2))], pool = ids.filter((i) => i !== start && (t > tries / 2 || !nb[start].includes(i)));
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const st = new Set(pool.slice(0, n)), u = solve(nb, st, start);
      if (u && u.every((x, i) => !x || i <= max) && u.slice(min).some(Boolean)) return { start, storms: [...st].sort((a, b) => a - b), used: u, tries: t + 1 };
    }
    return null;
  }
  root.Storm = { rng, deduce, solve, make, count, spread };
  if (typeof module === "object") module.exports = root.Storm;
})(typeof window === "object" ? window : globalThis);
