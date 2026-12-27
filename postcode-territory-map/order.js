"use strict";
/* The finished map on the page: a picture with a watermark before payment, the files after it. Everything is drawn in the browser; the list is kept only in this browser, so that it is still here when the buyer comes back from the payment page. */
(() => {
    /* A page may bring its own setup: keep and paid (names in the browser storage) and plan(now, options). Without it this is the UK page. */
    const S = window.TERRITORY_SETUP || {}, $ = (id) => document.getElementById(id), T = TERRITORY, F = FINISH, DAYS = 365, KEEP = S.keep || "territory-order", PAID = S.paid || "territory-paid";
    const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, drop = (k) => { try { localStorage.removeItem(k); } catch (e) { /* no storage */ } };
    const old = (v) => !v || !v.at || Date.now() - v.at > DAYS * 864e5; let paid = get(PAID), now = null, plan = null, turn = 0, extra, timer, back = false;
    if (old(paid)) { paid = null; drop(PAID); } if (old(get(KEEP))) { drop(KEEP); }
    const say = (s) => { $("final-status").textContent = s; };
    function look() {
        const until = paid && new Date(paid.at + DAYS * 864e5).toLocaleDateString(document.documentElement.lang || "en-GB", { day: "numeric", month: "long", year: "numeric" });
        $("buy").hidden = Boolean(paid); $("get").hidden = !paid; $("thanks").textContent = paid ? `Thank you. Your files are ready below. In this browser you can change the list, the title or the paper size and download again until ${until}.` : ""; $("thanks").hidden = !paid;
    }
    const url = new URL(location.href), id = url.searchParams.get("paid");
    if (id !== null) {
        if (/^cs_(live|test)_[A-Za-z0-9]{10,}$/.test(id)) { paid = { at: Date.now(), id }; put(PAID, paid); back = true; }
        url.searchParams.delete("paid"); history.replaceState(null, "", url.pathname + url.search + "#final");
        const was = get(KEEP); if (was && !$("data").value.trim()) { $("data").value = was.text; $("final-title").value = was.title; $("final-size").value = was.size; $("final-towns").checked = was.towns !== false; S.back?.(was); $("data").dispatchEvent(new Event("input")); }
        else if (paid && !$("data").value.trim()) { $("lost").hidden = false; $("try").scrollIntoView(); } // another browser, or storage is off
    }
    look();
    addEventListener("storage", (e) => { if (e.key === PAID) { const v = get(PAID); if (!old(v)) { paid = v; look(); show(); } } }); // paid in another tab

    const canvas = (svg, w, h, back) => new Promise((ok, no) => {
        const u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), i = new Image();
        i.onload = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h); URL.revokeObjectURL(u); c.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), back || "image/png", 0.92); };
        i.onerror = () => { URL.revokeObjectURL(u); no(new Error("image")); }; i.src = u;
    });
    const pixels = (P, long) => { const k = long / Math.max(P.W, P.H); return [Math.round(P.W * k), Math.round(P.H * k)]; };

    async function make(id) {
        const opt = { title: $("final-title").value.trim() || "Sales territories", size: $("final-size").value, towns: $("final-towns").checked };
        if (S.plan) { const P = await S.plan(now, opt); return id === turn ? P : null; }
        extra ||= Promise.all(["extra.json", "towns.json"].map((f) => fetch(f).then((r) => { if (!r.ok) { throw new Error(r.status); } return r.json(); }))).then(([x, t]) => ({ ...x, places: t })).catch((e) => { extra = null; throw e; });
        const X = await extra, own = [...new Set([...now.r.owner.keys()].map(T.area))], b = own.map((a) => X.boxes[a]).filter(Boolean).reduce((p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]);
        const half = Math.max(b[2] - b[0], b[3] - b[1]) * 0.8 + 5000, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, need = Object.keys(X.boxes).filter((a) => { const q = X.boxes[a]; return a !== "BT" && q[0] < cx + half && q[2] > cx - half && q[1] < cy + half && q[3] > cy - half; });
        const files = await Promise.all(need.map(TERRITORY_FILE)); if (id !== turn) { return null; }
        const bt = X.boxes.BT, close = bt[0] < cx + half && bt[2] > cx - half && bt[1] < cy + half && bt[3] > cy - half;
        return F.plan(now.r, F.land(Object.fromEntries(need.map((a, i) => [a, files[i]])), close || now.r.owner.has("BT") ? X.bt : null), { title: $("final-title").value.trim() || "Sales territories", size: $("final-size").value, towns: $("final-towns").checked ? X.places : null, ranges: (l) => T.ranges(l, now.by) });
    }
    async function show() {
        const id = ++turn; plan = null; $("final").hidden = !now; if (!now) { $("final-map").removeAttribute("src"); return; }
        if (back) { $("final").scrollIntoView(); } say("Drawing the finished map…"); $("get").querySelectorAll("button").forEach((q) => { q.disabled = true; });
        try {
            await new Promise((r) => setTimeout(r, 30)); const P = await make(id); if (id !== turn || !P) { return; }
            const pic = await canvas(F.svg(P, paid ? "" : "PREVIEW"), ...pixels(P, 1600), "image/jpeg"); if (id !== turn) { return; }
            const before = $("final-map").src; $("final-map").src = URL.createObjectURL(pic); $("final-map").alt = `Finished map: ${P.title}, ${P.rows.length} ${P.rows.length === 1 ? "territory" : "territories"}`; if (before.startsWith("blob:")) { URL.revokeObjectURL(before); }
            plan = P; if (back) { back = false; $("final").scrollIntoView(); } say(`${$("final-size").value}, ${P.W > P.H ? "landscape" : "portrait"}.${P.hidden ? ` ${P.hidden} ${P.say.one} label${P.hidden === 1 ? " does" : "s do"} not fit at this size; a larger one shows more.` : ""}`); $("get").querySelectorAll("button").forEach((q) => { q.disabled = false; });
        } catch (e) { if (id === turn) { say(e.message === "legend" ? "There are too many territories for this paper size. Please choose a larger one." : "The finished map could not be drawn. Please try again, or write to support@geoteam.app."); $("final-map").removeAttribute("src"); } }
    }
    const later = () => { clearTimeout(timer); timer = setTimeout(show, 500); };
    document.addEventListener("territories", (e) => { now = e.detail; clearTimeout(timer); if (now) { $("lost").hidden = true; } show(); });
    if (window.TERRITORY_NOW) { now = window.TERRITORY_NOW; show(); } // the list was read before this script had loaded
    $("final-title").addEventListener("input", later); $("final-size").addEventListener("change", show); $("final-towns").addEventListener("change", show);

    $("pay").addEventListener("click", (e) => {
        if (!plan || !now || $("data").value !== now.text) { e.preventDefault(); say("Please wait until the map is drawn."); return; }
        put(KEEP, { at: Date.now(), text: $("data").value, title: $("final-title").value, size: $("final-size").value, towns: $("final-towns").checked, ...S.keepMore?.() });
    });
    const save = (blob, ext) => { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = (plan.title.normalize("NFKD").replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "territory-map") + "." + ext; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); };
    const jobs = {
        svg: async (P) => new Blob([F.svg(P)], { type: "image/svg+xml" }),
        png: async (P) => canvas(F.svg(P), ...pixels(P, 4700)), // phones refuse much larger pictures
        pdf: async (P) => {
            if (F.writes(P)) { return F.pdf(P); }
            const out = []; for (const q of [P, ...F.listed(P)]) { const [w, h] = pixels(q, q === P ? 4700 : 2300); out.push({ W: q.W, H: q.H, w, h, jpeg: new Uint8Array(await (await canvas(F.svg({ title: P.title, ...q }), w, h, "image/jpeg")).arrayBuffer()) }); } return F.pdf(P, out); // letters that PDF fonts do not have: pictures instead of lines
        },
    };
    for (const b of $("get").querySelectorAll("button")) {
        b.addEventListener("click", async () => {
            if (!paid || !plan) { return; } const P = plan; b.disabled = true; say("Making the file…");
            try { save(await jobs[b.dataset.file](P), b.dataset.file); say("The file is saved to your downloads."); } catch (e) { say("The file could not be made in this browser. Please try another one, or write to support@geoteam.app and we will send it."); }
            b.disabled = false;
        });
    }
})();
