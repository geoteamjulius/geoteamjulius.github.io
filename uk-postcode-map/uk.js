"use strict";
/* UK postcodes for ZIP3.read. Nothing is guessed: what is not a UK postcode is returned with the reason. */
const UKMAP = (() => {
    const FULL = /^([A-Z]{1,2})(\d{1,2})([A-Z]?)\s*(\d[A-Z]{2})$/, OUT = /^([A-Z]{1,2})(\d{1,2})([A-Z]?)(?:\s+\d)?$/, AREA = /^([A-Z]{1,2})$/;
    const CREDIT = "Contains OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, National Statistics data © Crown copyright and database right 2026";
    /* "SW1A 1AA", "sw1a1aa", "SW1A", "SW1A 1" and "SW": the area SW and, except for the last, the district SW1. */
    function parse(code) {
        const s = String(code).trim().toUpperCase().replace(/\s+/g, " "), c = FULL.exec(s) || FULL.exec(s.replace(/ /g, "")) || OUT.exec(s) || AREA.exec(s);
        return c ? { area: c[1], district: c[2] === undefined ? null : c[1] + +c[2] } : null;
    }
    const AWAY = { JE: "Jersey", GY: "Guernsey", IM: "the Isle of Man" };
    /* level: "area" or "district"; areas: every UK postcode area; shown: the areas on this map. */
    function kind(level, areas, shown) {
        return {
            cells(line) {
                if (/[\t;,]/.test(line)) { return ZIP3_.cells(line); }
                const c = /^([A-Za-z]{1,2}\d{1,2}[A-Za-z]?\s*\d[A-Za-z]{2})(?:\s+(.*))?$/.exec(line.trim());
                return c ? [c[1], ...(c[2] || "").split(/\s+/)] : ZIP3_.cells(line);
            },
            heading: (code) => !parse(code),
            place: (m) => (r) => {
                const p = parse(r.zip);
                if (!p) { return { why: "not a UK postcode" }; }
                if (AWAY[p.area]) { return { why: `${AWAY[p.area]} is not on the map` }; }
                if (!areas.includes(p.area)) { return { why: `no UK postcode starts with ${p.area}` }; }
                if (level === "area") { return { id: p.area }; }
                if (!shown.includes(p.area)) { return { out: true }; }
                if (!p.district) { return { why: "only the area, not the district" }; }
                return m.by[p.district] ? { id: p.district } : { why: "this district is not on the map" };
            },
            columns: "more than one column after the postcode",
        };
    }
    const ZIP3_ = typeof ZIP3 !== "undefined" ? ZIP3 : require("../3-digit-zip-code-map/map.js");
    const LONDON = "E EC N NW SE SW W WC HA UB TW KT SM CR BR DA RM IG EN".split(" "), INNER = LONDON.slice(0, 8);
    /* The inner areas of the London map, with the frame drawn close around them. */
    function inner(m) {
        const f = m.f.filter((r) => INNER.includes(parse(r.i).area)), st = m.st.filter((r) => INNER.includes(r.i)), side = (i, best) => best(...f.map((r) => r.box[i])), x = side(0, Math.min) - 4, y = side(1, Math.min) - 4;
        return { ...m, f, st, by: Object.fromEntries(f.map((r) => [r.i, r])), view: [x, y, side(2, Math.max) + 4 - x, side(3, Math.max) + 4 - y].map((n) => Math.round(n * 100) / 100) };
    }
    return { parse, kind, inner, LONDON, INNER, CREDIT };
})();
if (typeof module !== "undefined") { module.exports = UKMAP; }
