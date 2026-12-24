// Adds the ISO codes of our own lists (/maps/*/*.csv) to the maps of /clickable-map/, so that a code copied from there is found. Run by clickable-map.sh.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const maps = fs.readdirSync(path.join(root, "clickable-map/maps")).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(read(`clickable-map/maps/${f}`))]).filter(([, m]) => m.regions);
const norm = new Function(`${read("clickable-map/core.js")};return RM`)().norm; let added = 0, lists = 0;
for (const dir of fs.readdirSync(path.join(root, "maps"))) {
    if (!fs.statSync(path.join(root, "maps", dir)).isDirectory()) { continue; }
    const csv = fs.readdirSync(path.join(root, "maps", dir)).find((f) => f.endsWith(".csv")); if (!csv) { continue; }
    const rows = read(`maps/${dir}/${csv}`).replace(/^\ufeff/, "").trim().split(/\r?\n/).slice(1).map((l) => l.match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')));
    const best = maps.map(([f, m]) => { const by = new Map(m.regions.map((r) => [norm(r.name), r])); return [rows.filter((r) => by.has(norm(r[1]))).length, f, m, by]; }).sort((a, b) => b[0] - a[0])[0];
    if (best[0] !== rows.length || rows.length !== best[2].regions.length) { throw new Error(`${csv}: ${best[0]} of ${rows.length} names found in ${best[1]}`); }
    lists++; for (const [code, name] of rows) { const r = best[3].get(norm(name)); if (r.id !== code && !(r.alt ||= []).includes(code)) { r.alt.push(code); added++; } }
}
for (const [f, m] of maps) { fs.writeFileSync(path.join(root, "clickable-map/maps", f), JSON.stringify(m)); }
console.log(`${lists} lists, ${added} codes added`);
