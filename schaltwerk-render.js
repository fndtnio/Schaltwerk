/* =====================================================================
 * SCHALTWERK — the event view (SVG). A pure view over the core: it never
 * re-derives a rule. It draws the mix as cards (one per agent instance) with
 * their sites along the bottom edge — a state site is a disc, a link site a
 * square, a dual site a disc with a square grip-frame when bound — stacks
 * interchangeable molecules into one POOL card with a count — draws every
 * BOND as an arc between the two sites it joins, and
 * draws a FIRING as what it is: a group leaving one site and arriving on
 * another, a bond growing between two bare sites, a bond shrinking away when
 * broken, a state flipping with a pulse, a created agent arriving with a pulse,
 * a destroyed agent fading out of the picture it was in, a STRAND as a row of
 * letter tiles with a window around the cursor on it, a written letter flying
 * to the end of its transcript.
 *
 * `layoutMix` is pure (no DOM) and Node-tested; `createView` owns the SVG.
 * UMD like the core: window.SchaltwerkRender in the browser, require() in Node.
 * ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SchaltwerkRender = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const BARE = "-";
  // engineering-paper theme, shared with the family
  const T = { paper: "#f7f2e6", card: "#fbf8ef", ink: "#22304a", soft: "rgba(34,48,74,0.55)", faint: "rgba(34,48,74,0.18)",
              group: "#c8442a", plain: "#2a8a8c", hot: "#c9a227" };
  const CARD_H = 46, SITE_R = 11, ROW_GAP = 58, COL_GAP = 12, MARGIN = 24;
  const TILE = 15, TILES_MAX = 22;                       // a strand shows at most this many letters: a window around its cursor
  // one colour per base, the family's: A teal, C water, G gold, T vermilion, U violet
  const BASE = { A: "#2a8a8c", C: "#4f7fb3", G: "#c9a227", T: "#c8442a", U: "#7a5ea6" };
  const MONO = "'IBM Plex Mono', monospace";
  // the core's storage format, read here only to find bonds (the renderer derives nothing else)
  const isCursor = v => typeof v === "string" && v.includes("^");
  const isLink = v => typeof v === "string" && v.includes("#") && !v.includes("^");
  const cursorOf = v => isCursor(v) ? { strand: v.slice(0, v.indexOf("^")), pos: +v.slice(v.indexOf("^") + 1) } : null;
  const stateOf = v => (typeof v === "string" && v.includes("@")) ? v.slice(0, v.indexOf("@")) : (isLink(v) || isCursor(v) ? undefined : v);
  const linkOf = v => typeof v !== "string" || isCursor(v) ? BARE : v.includes("@") ? v.slice(v.indexOf("@") + 1) : isLink(v) ? v : BARE;
  const bondKey = (a, b) => [a.id + "." + a.site, b.id + "." + b.site].sort().join("~");
  // rung 10a: two molecules nothing tells apart (same agent, same states, no bonds) share a pool
  const poolKeyOf = (model, inst, held) => {
    const agent = model.agentsByName[inst.agent]; const parts = [];
    if (agent.kind === "strand") return held.has(inst.id) ? null : inst.agent + "=" + inst.seq;
    for (const st of agent.sites) { const v = inst.sites[st.name]; if (st.kind === "cursor") { if (v !== BARE) return null; continue; } if (st.kind !== "state" && linkOf(v) !== BARE) return null; if (st.kind !== "link") parts.push(st.name + "=" + stateOf(v)); }
    return inst.agent + "(" + parts.join(",") + ")";
  };

  /* ---------------- pure layout ---------------- */
  // one column per agent type (declaration order). A type whose instances do not fit the height in one
  // stack gets sub-columns; each column is as wide as its cards need, and the whole row is scaled to the
  // frame when it would overflow. Sites are spaced along the card's bottom edge; bonds are arcs between sites.
  function layoutMix(model, instances, width, height) {
    const types = model.agents.map(a => a.name).filter(n => instances.some(i => i.agent === n));
    const rowH = CARD_H + ROW_GAP;
    const rows = Math.max(1, Math.floor((height - 2 * MARGIN) / rowH));
    // cursors: which strand each one is on, and where (drawn as a connector and a marker on the tile)
    const cursors = [];
    for (const inst of instances) for (const [site, v] of Object.entries(inst.sites)) { const c = cursorOf(v); if (c) cursors.push({ id: inst.id, site, strand: c.strand, pos: c.pos }); }
    const held = new Set(cursors.map(c => c.strand));
    // fold pools: one entry per pool (its first member stands for it), one per bound molecule
    const folded = [], byKey = new Map();
    for (const inst of instances) {
      const k = poolKeyOf(model, inst, held);
      if (k !== null && byKey.has(k)) { byKey.get(k).members.push(inst.id); continue; }
      const e = { inst, members: [inst.id] };
      if (k !== null) byKey.set(k, e);
      folded.push(e);
    }
    const plan = types.map(t => {
      const agent = model.agentsByName[t], list = folded.filter(e => e.inst.agent === t);
      const cardW = agent.kind === "strand"
        ? Math.max(96, Math.min(TILES_MAX, Math.max(...list.map(e => e.inst.seq.length)) + 1) * TILE + 28)
        : Math.max(96, 34 * agent.sites.length + 36);
      const sub = Math.ceil(list.length / rows);
      return { agent, list, cardW, sub, demand: sub * (cardW + COL_GAP) };
    });
    const total = plan.reduce((a, p) => a + p.demand, 0);
    const scale = Math.min(1, (width - 2 * MARGIN) / Math.max(1, total));
    let x = MARGIN + ((width - 2 * MARGIN) - total * scale) / 2;
    const cards = [];
    for (const p of plan) {
      const w = p.cardW * scale, cellW = (p.cardW + COL_GAP) * scale, n = p.agent.sites.length;
      const perSub = Math.ceil(p.list.length / p.sub);
      const y0 = Math.max(MARGIN + rowH / 2, height / 2 - perSub * rowH / 2 + rowH / 2);
      p.list.forEach(({ inst, members }, k) => {
        const sc = Math.floor(k / perSub), r = k % perSub;
        const cx = x + cellW * (sc + 0.5), cy = y0 + r * rowH;
        const sites = p.agent.sites.map((s, j) => ({ name: s.name, kind: s.kind, state: stateOf(inst.sites[s.name]), link: linkOf(inst.sites[s.name]), cursor: cursorOf(inst.sites[s.name]), group: !!s.group,
          x: cx - w / 2 + (j + 0.5) * (w / Math.max(1, n)), y: cy + CARD_H / 2 }));
        const card = { id: inst.id, agent: p.agent.name, members, count: members.length, x: cx, y: cy, w, h: CARD_H, sites };
        if (p.agent.kind === "strand") {
          // the window: TILES_MAX letters (plus the end slot) around the cursor(s) on this strand, else the head
          const seq = inst.seq, slots = seq.length + 1, shown = Math.min(TILES_MAX, slots);
          const on = cursors.filter(c => c.strand === inst.id).map(c => c.pos);
          const focus = on.length ? Math.max(...on) : 1;
          const start = Math.max(1, Math.min(focus - Math.floor(shown / 2), slots - shown + 1));
          const tileScale = Math.min(1, (w - 28) / (shown * TILE));
          const x0 = cx - (shown * TILE * tileScale) / 2;
          card.strand = { seq, start, end: start + shown - 1, slots, tile: TILE * tileScale, x0, y: cy + 4,
            tileX: pos => x0 + (pos - start + 0.5) * TILE * tileScale, hiddenBefore: start - 1, hiddenAfter: slots - (start + shown - 1) };
        }
        cards.push(card);
      });
      x += p.demand * scale;
    }
    const at = (id, site) => { const c = cards.find(k => k.members.includes(id)); const s = c && c.sites.find(x => x.name === site); return s && { id, site, x: s.x, y: s.y }; };
    const bonds = [];
    for (const c of cards) for (const s of c.sites) {
      if (s.link === BARE) continue;
      const dot = s.link.lastIndexOf("."); const other = at(s.link.slice(0, dot), s.link.slice(dot + 1));
      const me = { id: c.id, site: s.name, x: s.x, y: s.y };
      if (other && me.id + "." + me.site < s.link) bonds.push({ key: bondKey(me, other), a: me, b: other, d: arc(me, other) });
    }
    // cursor connectors: from the cursor site on its agent's card to the tile under it (if that tile is in the window)
    const links = [];
    for (const c of cursors) {
      const from = cards.find(k => k.members.includes(c.id)), to = cards.find(k => k.members.includes(c.strand));
      if (!from || !to || !to.strand) continue;
      const s = from.sites.find(x => x.name === c.site);
      const inWindow = c.pos >= to.strand.start && c.pos <= to.strand.end;
      links.push({ id: c.id, site: c.site, strand: c.strand, pos: c.pos, atEnd: c.pos >= to.strand.slots, from: { x: s.x, y: s.y },
                   to: { x: inWindow ? to.strand.tileX(c.pos) : (c.pos < to.strand.start ? to.strand.x0 : to.strand.x0 + (to.strand.end - to.strand.start + 1) * to.strand.tile), y: to.strand.y - 2 } });
    }
    return { cards, bonds, links, width, height };
  }
  // a quadratic arc bulging away from the cards (downward; sideways when the ends are stacked)
  function arc(a, b) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (ny < 0 || (Math.abs(ny) < 1e-6 && nx < 0)) { nx = -nx; ny = -ny; }
    const k = Math.min(44, 0.14 * len) + 12;
    return `M ${a.x} ${a.y} Q ${mx + nx * k} ${my + ny * k} ${b.x} ${b.y}`;
  }

  /* ---------------- the view ---------------- */
  function createView(refs) {
    const svg = refs.svg;
    const NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined) e.setAttribute(k, v);
      (parent || svg).appendChild(e); return e;
    };
    const text = (x, y, s, attrs, parent) => { const t = el("text", { x, y, "font-family": MONO, ...attrs }, parent); t.textContent = s; return t; };
    let layout = null;

    function size() {
      const r = svg.getBoundingClientRect();
      const w = Math.max(320, r.width || 640), h = Math.max(240, r.height || 400);
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      return { w, h };
    }

    // hidden: the group is in flight (draw the site bare); hiddenBond: the grip is still forming (draw it free)
    function drawSite(s, parent, hidden, hiddenBond) {
      const g = el("g", { class: "site", "data-site": s.name }, parent);
      if (s.kind === "cursor") {
        // a cursor site is a diamond: filled when it holds a position
        const d = SITE_R * 1.05, held = !!s.cursor;
        el("path", { d: `M ${s.x} ${s.y - d} L ${s.x + d} ${s.y} L ${s.x} ${s.y + d} L ${s.x - d} ${s.y} Z`, fill: held ? T.ink : T.card, stroke: T.ink, "stroke-width": 1.6, "stroke-dasharray": held ? undefined : "3 3" }, g);
      } else if (s.kind === "link") {
        const bound = !hiddenBond && s.link !== BARE, d = SITE_R * 0.9;
        el("rect", { x: s.x - d, y: s.y - d, width: 2 * d, height: 2 * d, rx: 3, fill: bound ? T.ink : T.card, stroke: T.ink,
                     "stroke-width": 1.6, "stroke-dasharray": bound ? undefined : "3 3" }, g);
      } else {
        // a dual site that is gripped wears a square frame — the SH2 holding the group
        if (s.kind === "dual" && !hiddenBond && s.link !== BARE) {
          const d = SITE_R + 3.5;
          el("rect", { x: s.x - d, y: s.y - d, width: 2 * d, height: 2 * d, rx: 3, fill: "none", stroke: T.ink, "stroke-width": 1.8 }, g);
        }
        const bare = hidden || s.state === BARE;
        el("circle", { cx: s.x, cy: s.y, r: SITE_R, fill: bare ? T.card : (s.group ? T.group : T.plain), stroke: T.ink,
                       "stroke-width": 1.6, "stroke-dasharray": bare ? "3 3" : undefined }, g);
        // a short state (P, V, F) sits in the disc; a long one (braked, open) is written under the site name
        if (!bare && s.state.length <= 2) text(s.x, s.y + 3.5, s.state, { "text-anchor": "middle", "font-size": 10, "font-weight": 600, fill: "#fff" }, g);
        else if (!bare) text(s.x, s.y + SITE_R + 22, s.state, { "text-anchor": "middle", "font-size": 9, "font-weight": 600, fill: s.group ? T.group : T.plain }, g);
      }
      text(s.x, s.y + SITE_R + 12, s.name, { "text-anchor": "middle", "font-size": 9, fill: T.soft }, g);
    }

    // draw a state. opts: hide = set of "id.site" whose group is in flight; hot = ids to highlight; hideBonds = bond keys still forming
    function render(model, state, opts) {
      const { hide = new Set(), hot = new Set(), hideBonds = new Set() } = opts || {};
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const { w, h } = size();
      layout = layoutMix(model, state.instances, w, h);
      if (!layout.cards.length) {
        text(w / 2, h / 2, "declare a mix to see it", { "text-anchor": "middle", fill: T.soft, "font-size": 12, "font-family": "'Fraunces', serif", "font-style": "italic" });
        return layout;
      }
      const bondLayer = el("g", { class: "bonds" });
      for (const b of layout.bonds) if (!hideBonds.has(b.key))
        el("path", { d: b.d, fill: "none", stroke: T.ink, "stroke-width": 2.2, "stroke-linecap": "round" }, bondLayer);
      for (const c of layout.cards) {
        const g = el("g", { class: "card", "data-id": c.id });
        const isHot = c.members.some(id => hot.has(id));
        // a pool draws as a short stack: two offset shadows behind the card, and a count instead of a number
        if (c.count > 1) { el("rect", { x: c.x - c.w / 2 + 8, y: c.y - c.h / 2 + 8, width: c.w, height: c.h, rx: 8, fill: T.card, stroke: T.ink, "stroke-width": 1.2 }, g); }
        el("rect", { x: c.x - c.w / 2 + 3, y: c.y - c.h / 2 + 3, width: c.w, height: c.h, rx: 8, fill: c.count > 1 ? T.card : T.faint, stroke: c.count > 1 ? T.ink : undefined, "stroke-width": c.count > 1 ? 1.2 : undefined }, g);
        el("rect", { x: c.x - c.w / 2, y: c.y - c.h / 2, width: c.w, height: c.h, rx: 8, fill: T.card, stroke: isHot ? T.hot : T.ink, "stroke-width": isHot ? 3 : 2 }, g);
        if (c.strand) {
          // a strand: its name small at the top-left, then the letter tiles, an open slot at the end, and "+N" for what the window hides
          const st = c.strand;
          text(c.x - c.w / 2 + 8, c.y - c.h / 2 + 11, `${c.agent} ${c.count > 1 ? "× " + c.count : "#" + c.id.split("#")[1]} · ${st.seq.length} nt`, { "font-size": 9, fill: T.soft }, g);
          if (st.hiddenBefore) text(st.x0 - 4, st.y + 4, `+${st.hiddenBefore}`, { "text-anchor": "end", "font-size": 8, fill: T.soft }, g);
          for (let pos = st.start; pos <= st.end; pos++) {
            const tx = st.tileX(pos), letter = st.seq[pos - 1];
            if (letter === undefined) { el("rect", { x: tx - st.tile / 2 + 1, y: st.y - st.tile / 2 + 1, width: st.tile - 2, height: st.tile - 2, rx: 2, fill: "none", stroke: T.ink, "stroke-width": 1, "stroke-dasharray": "2 2" }, g); continue; }
            if (hide.has(c.id + ".tile" + pos)) continue;                                   // a letter still in flight
            el("rect", { x: tx - st.tile / 2 + 1, y: st.y - st.tile / 2 + 1, width: st.tile - 2, height: st.tile - 2, rx: 2, fill: BASE[letter] || T.plain }, g);
            text(tx, st.y + 3.5, letter, { "text-anchor": "middle", "font-size": Math.round(10 * st.tile / TILE), "font-weight": 600, fill: "#fff" }, g);
          }
          if (st.hiddenAfter) text(st.x0 + (st.end - st.start + 1) * st.tile + 4, st.y + 4, `+${st.hiddenAfter}`, { "font-size": 8, fill: T.soft }, g);
        } else {
          text(c.x, c.y - 4, c.agent, { "text-anchor": "middle", "font-size": 13, "font-weight": 500, fill: T.ink }, g);
          text(c.x, c.y + 11, c.count > 1 ? "× " + c.count : "#" + c.id.split("#")[1], { "text-anchor": "middle", "font-size": c.count > 1 ? 10 : 9, "font-weight": c.count > 1 ? 600 : 400, fill: c.count > 1 ? T.ink : T.soft }, g);
        }
        for (const s of c.sites) {
          const hiddenBond = s.link !== BARE && hideBonds.has(bondKey({ id: c.id, site: s.name }, { id: s.link.slice(0, s.link.lastIndexOf(".")), site: s.link.slice(s.link.lastIndexOf(".") + 1) }));
          drawSite(s, g, hide.has(c.id + "." + s.name), hiddenBond);
          // rung 10s: the site a declared switch is held by wears a dashed ring — ink while held, vermilion once it has let go
          for (const sw of model.switches || []) {
            if (sw.holds.agent !== c.agent || sw.holds.site !== s.name) continue;
            const heldNow = s.state === sw.holds.state;
            // the ring alone: the site already carries its name and state beneath it, and the pane says the rest
            el("circle", { cx: s.x, cy: s.y, r: SITE_R + 5, fill: "none", stroke: heldNow ? T.ink : T.group, "stroke-width": 1.4, "stroke-dasharray": "3 2" }, g);
          }
        }
      }
      // cursor connectors: a dotted line from the diamond to the tile under it, and a small marker above the tile
      const linkLayer = el("g", { class: "cursors" });
      for (const l of layout.links) {
        el("path", { d: `M ${l.from.x} ${l.from.y} C ${l.from.x} ${l.from.y + 30}, ${l.to.x} ${l.to.y - 30}, ${l.to.x} ${l.to.y - 8}`, fill: "none", stroke: T.ink, "stroke-width": 1.4, "stroke-dasharray": "2 3" }, linkLayer);
        el("path", { d: `M ${l.to.x} ${l.to.y - 1} L ${l.to.x - 4} ${l.to.y - 8} L ${l.to.x + 4} ${l.to.y - 8} Z`, fill: T.ink }, linkLayer);
      }
      return layout;
    }

    const sitePos = (id, site) => { const c = layout.cards.find(k => k.members.includes(id)); return c && c.sites.find(s => s.name === site); };

    // animate a firing's events, then show the settled state. `next` is the state AFTER firing; `prev` the
    // state before it, needed when something is destroyed (it has to be drawn to be seen going).
    function animate(model, next, events, done, prev) {
      const transfers = events.filter(e => e.kind === "transfer"), binds = events.filter(e => e.kind === "bind"),
            sets = events.filter(e => e.kind === "set"), unbinds = events.filter(e => e.kind === "unbind"), creates = events.filter(e => e.kind === "create"),
            destroys = events.filter(e => e.kind === "destroy"), writes = events.filter(e => e.kind === "write");
      if (destroys.length && prev) return animateDestroy(model, prev, next, events, done);
      // every participant glows — context too, though no event names it (it was needed)
      const last = next.trace && next.trace[next.trace.length - 1];
      const hot = new Set(last ? last.instances : events.flatMap(e => e.kind === "transfer" ? [e.from.id, e.to.id] : (e.kind === "bind" || e.kind === "unbind") ? [e.a.id, e.b.id] : [e.id]));
      const hide = new Set([...transfers.map(e => e.to.id + "." + e.to.site), ...writes.map(e => e.strand + ".tile" + e.pos)]);
      const hideBonds = new Set(binds.map(e => bondKey(e.a, e.b)));
      render(model, next, { hide, hot, hideBonds });
      const settle = () => { render(model, next, { hot }); setTimeout(() => { render(model, next); done && done(); }, 220); };
      if (!transfers.length && !binds.length && !sets.length && !unbinds.length && !creates.length && !writes.length) { setTimeout(settle, 250); return; }
      // a written letter: a tile flies from the writing cursor's diamond to its slot at the end of the strand
      const lettering = writes.map(e => {
        const a = sitePos(e.id, e.site), card = layout.cards.find(k => k.members.includes(e.strand));
        const b = card && card.strand ? { x: card.strand.tileX(e.pos), y: card.strand.y } : a;
        const g = el("g", { class: "flight" });
        el("rect", { x: a.x - 7, y: a.y - 7, width: 14, height: 14, rx: 2, fill: BASE[e.letter] || T.plain, stroke: T.ink, "stroke-width": 1 }, g);
        text(a.x, a.y + 3.5, e.letter, { "text-anchor": "middle", "font-size": 10, "font-weight": 600, fill: "#fff" }, g);
        return { g, a, b };
      });
      // a created agent: its card is already drawn (the layout grew); a ring pulses out of it to say "this is new"
      const arriving = creates.map(e => { const c = layout.cards.find(k => k.members.includes(e.id)); return { ring: el("rect", { x: c.x - c.w / 2, y: c.y - c.h / 2, width: c.w, height: c.h, rx: 8, fill: "none", stroke: T.hot, "stroke-width": 3 }), c }; });
      // a broken bond: the state after has no arc, so draw the old one and let it shrink back
      const shrinking = unbinds.map(e => {
        const a = sitePos(e.a.id, e.a.site), b = sitePos(e.b.id, e.b.site);
        const p = el("path", { d: arc(a, b), fill: "none", stroke: T.hot, "stroke-width": 2.6, "stroke-linecap": "round" });
        const L = p.getTotalLength ? p.getTotalLength() : 200;
        p.setAttribute("stroke-dasharray", L);
        return { p, L };
      });
      // a plain state flip: the new state is already drawn; a ring pulses out of the site to say "this just changed"
      const pulsing = sets.map(e => { const p = sitePos(e.id, e.site); return { ring: el("circle", { cx: p.x, cy: p.y, r: SITE_R, fill: "none", stroke: T.hot, "stroke-width": 3 }) }; });
      const flying = transfers.map(e => {
        const a = sitePos(e.from.id, e.from.site), b = sitePos(e.to.id, e.to.site);
        const g = el("g", { class: "flight" });
        el("circle", { cx: a.x, cy: a.y, r: SITE_R, fill: T.group, stroke: T.ink, "stroke-width": 1.6 }, g);
        text(a.x, a.y + 3.5, e.group, { "text-anchor": "middle", "font-size": 10, "font-weight": 600, fill: "#fff" }, g);
        return { g, a, b };
      });
      const growing = binds.map(e => {
        const b = layout.bonds.find(x => x.key === bondKey(e.a, e.b));
        const p = el("path", { d: b.d, fill: "none", stroke: T.hot, "stroke-width": 2.6, "stroke-linecap": "round" });
        const L = p.getTotalLength ? p.getTotalLength() : 200;
        p.setAttribute("stroke-dasharray", L); p.setAttribute("stroke-dashoffset", L);
        return { p, L };
      });
      const dur = 700, t0 = performance.now();
      const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const tick = now => {
        const t = Math.min(1, (now - t0) / dur), k = ease(t);
        for (const f of flying) {
          const x = f.a.x + (f.b.x - f.a.x) * k, y = f.a.y + (f.b.y - f.a.y) * k - 40 * Math.sin(Math.PI * k);
          f.g.setAttribute("transform", `translate(${x - f.a.x}, ${y - f.a.y})`);
        }
        for (const g of growing) g.p.setAttribute("stroke-dashoffset", g.L * (1 - k));
        for (const q of pulsing) { q.ring.setAttribute("r", SITE_R + 22 * k); q.ring.setAttribute("opacity", 1 - k); }
        for (const f of lettering) { const x = f.a.x + (f.b.x - f.a.x) * k, y = f.a.y + (f.b.y - f.a.y) * k - 30 * Math.sin(Math.PI * k); f.g.setAttribute("transform", `translate(${x - f.a.x}, ${y - f.a.y})`); }
        for (const u of shrinking) u.p.setAttribute("stroke-dashoffset", u.L * k);
        for (const a of arriving) { const g = 14 * k; a.ring.setAttribute("x", a.c.x - a.c.w / 2 - g); a.ring.setAttribute("y", a.c.y - a.c.h / 2 - g); a.ring.setAttribute("width", a.c.w + 2 * g); a.ring.setAttribute("height", a.c.h + 2 * g); a.ring.setAttribute("opacity", 1 - k); }
        if (t < 1) requestAnimationFrame(tick); else settle();
      };
      requestAnimationFrame(tick);
    }

    // a destroying firing is drawn on the state BEFORE it: groups fly off the doomed cards, their bonds
    // shrink away, and the cards themselves fade to paper; then the settled state is drawn without them
    function animateDestroy(model, prev, next, events, done) {
      const last = next.trace && next.trace[next.trace.length - 1];
      const hot = new Set(last ? last.instances : []);
      const transfers = events.filter(e => e.kind === "transfer"), unbinds = events.filter(e => e.kind === "unbind"), destroys = events.filter(e => e.kind === "destroy");
      render(model, prev, { hot, hide: new Set(transfers.map(e => e.to.id + "." + e.to.site)), hideBonds: new Set(unbinds.map(e => bondKey(e.a, e.b))) });
      const flying = transfers.map(e => {
        const a = sitePos(e.from.id, e.from.site), b = sitePos(e.to.id, e.to.site);
        const g = el("g", { class: "flight" });
        el("circle", { cx: a.x, cy: a.y, r: SITE_R, fill: T.group, stroke: T.ink, "stroke-width": 1.6 }, g);
        text(a.x, a.y + 3.5, e.group, { "text-anchor": "middle", "font-size": 10, "font-weight": 600, fill: "#fff" }, g);
        return { g, a, b };
      });
      const shrinking = unbinds.map(e => {
        const a = sitePos(e.a.id, e.a.site), b = sitePos(e.b.id, e.b.site);
        const p = el("path", { d: arc(a, b), fill: "none", stroke: T.hot, "stroke-width": 2.6, "stroke-linecap": "round" });
        const L = p.getTotalLength ? p.getTotalLength() : 200; p.setAttribute("stroke-dasharray", L); return { p, L };
      });
      const fading = destroys.map(e => { const c = layout.cards.find(k => k.members.includes(e.id)); return el("rect", { x: c.x - c.w / 2 - 6, y: c.y - c.h / 2 - 6, width: c.w + 12, height: c.h + 40, rx: 10, fill: T.card, opacity: 0 }); });
      const dur = 800, t0 = performance.now();
      const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const tick = now => {
        const t = Math.min(1, (now - t0) / dur), k = ease(t);
        for (const f of flying) { const x = f.a.x + (f.b.x - f.a.x) * k, y = f.a.y + (f.b.y - f.a.y) * k - 40 * Math.sin(Math.PI * k); f.g.setAttribute("transform", `translate(${x - f.a.x}, ${y - f.a.y})`); }
        for (const u of shrinking) u.p.setAttribute("stroke-dashoffset", u.L * k);
        for (const r of fading) r.setAttribute("opacity", Math.min(1, k * 1.4));
        if (t < 1) requestAnimationFrame(tick);
        else { render(model, next, { hot }); setTimeout(() => { render(model, next); done && done(); }, 220); }
      };
      requestAnimationFrame(tick);
    }

    return { render, animate, get layout() { return layout; } };
  }

  return { layoutMix, arc, createView, theme: T };
});
