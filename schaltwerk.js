/* =====================================================================
 * SCHALTWERK v0.2 — language core (pure: parser + token-game semantics)
 * No DOM. Runs in the browser (window.Schaltwerk) and in Node
 * (module.exports), so the playground and the tests exercise one source.
 * A standalone project in the Hamburg family (Strangschrift, Strombild,
 * Werdenfaltung): text-canonical source, runnable rungs, a regression net.
 * It shares the house philosophy with its siblings but no code.
 *
 * The level: the MOLECULAR EVENT. Strangschrift says what a molecule IS (a
 * sequence). Strombild says HOW MUCH of something accumulates over time.
 * Neither says what one molecule does to another. That gap — a phosphate
 * group handed from ATP to a tyrosine, and the protein that then does a
 * thing — is this tool's level. Molecules are AGENTS with SITES; a site has
 * a STATE or holds a BOND; a RULE says what happens when agents in given
 * states, bound in a given way, meet. The formalism is rule-based modelling
 * (Kappa, BioNetGen); what is new is the discipline and the picture: the
 * individual act, drawn.
 *
 * Two REGISTERS, held apart on purpose (the family's load-bearing idea):
 *   • DECLARED — every rule. Which agents meet, which site changes, what it
 *     becomes, who binds whom. The language cannot derive mechanism; you
 *     state it and the tool draws the claim.
 *   • COMPUTED — what follows from the declared rules, exactly:
 *       - which firings are ENABLED in a given mix (the matching — through
 *         bonds, so "the JAK2 on the receptor next to yours" is a pattern),
 *       - which agents are CONTEXT (needed by a rule, unchanged by it),
 *       - which GROUP MOVES where (a transfer), and that groups are
 *         CONSERVED — a rule that makes a phosphate from nothing is an error,
 *       - the state after a firing.
 *
 * NO RATES. Real rule-based tools demand a rate per rule, and every one would
 * be a guess. This is a TOKEN GAME: a rule is enabled or it is not; you step
 * the mix and watch what becomes possible. The choice of WHICH enabled firing
 * fires is a choice, so it is externalised — the UI lists them and you pick
 * (or ask for a random one and the trace says so). Rates, if they ever come,
 * are an explicit opt-in — a later rung, never a default.
 *
 * Rung 1 — one kinase, one substrate, ATP: a phosphate moves.
 * Rung 2 — BONDS. A site may hold a bond to a site on another agent; a rule
 *   binds two bare sites, and a rule's left side may REQUIRE a bond, so the
 *   match reaches through it. Forced by trans-phosphorylation: a JAK2 can
 *   phosphorylate only the JAK2 docked on the receptor its own receptor is
 *   dimerised with — a pattern four bonds long. Rules still do not create or
 *   destroy agents, and do not break bonds (both are later rungs).
 * Rung 3 — the brake and the gate. JAK2's JH2 as a plain state the kinase must
 *   have `open`; EPO bridging the paired receptors as what opens it; V617F as a
 *   rule whose left side is one molecule. The language needed one word: `bound`
 *   — a link-site constraint meaning bound-to-something, partner unnamed.
 * Rung 4 — downstream, and BOND BREAKING. The active kinase phosphorylates the
 *   receptor tail; STAT5 docks on that phosphate by its SH2 domain, is
 *   phosphorylated, LEAVES, and pairs. A rule may now break a bond: both ends
 *   bound by a label on the left, both shown bare on the right.
 * Rung 5 — the off switch, and the DUAL SITE. A phosphatase docks on a second
 *   phosphotyrosine and strips the kinase's. Two gripped tyrosines on one tail
 *   made the rung-4 workaround (a state site plus a shadow link site) a
 *   pattern, so a site may now be both: `Y343{-, P}[STAT5.sh2]`. One law comes
 *   with it and is CHECKED: no group, no grip — a dual site that ends bare
 *   cannot stay bound, and cannot be bound while bare.
 * Rung 6 — agents FROM SEQUENCE. Strangschrift exports `agent` lines whose
 *   sites are residues of the real protein, checked letter for letter; you
 *   paste the block. So an agent may now be declared in PARTS: a second
 *   `agent X : …` line adds sites, and a state site from the sequence may be
 *   completed by a link declaration here into a dual site (the sequence says
 *   the residue is a tyrosine; the model says who grips it).
 * Rung 7 — FACTORS, and the hand-off back. `factor <Name> = <pattern> + …`
 *   names a complex (the STAT5 pair) — DECLARED; how many of it the mix holds
 *   is COMPUTED by the same matching rules use. `schaltwerk-strang.js` exports
 *   that presence for Strangschrift, where the factor's motif and the promoter
 *   it finds live. Phosphate to promoter, by two text files.
 * Rung 8 — CREATION: the loop through the nucleus. The STAT5 pair makes a
 *   gene product (SOCS1) that comes back and sits on the kinase's activation
 *   loop. A rule's right side may list MORE agents than its left: the extra
 *   ones are created, born with default states, unbound, and bare of groups
 *   (a phosphate cannot be made from nothing — the census still balances).
 * Rung 9 — DESTRUCTION. SOCS1's SOCS box sends the kinase it holds to the
 *   proteasome. On the right, `-JAK2` in the left's position means that agent
 *   is gone. Nothing leaves the census: a destroyed agent takes no bonds with
 *   it (each must be shown bare or broken in the rule) and its groups must go
 *   somewhere (the phosphate on its loop goes to water, as a phosphatase would
 *   send it). The validator insists on both.
 * Rung 10a — POOLS. Molecules of one kind, in one state, bound to nothing are
 *   interchangeable: six free ATP are a pool of six, not six choices. The
 *   core names the pools, and `enabledPooled` folds firings that differ only
 *   in WHICH interchangeable molecule they use into one entry that says how
 *   many ways it can happen. A choice among identical things is not a choice,
 *   so nothing is hidden; the trace still records the molecule that was used.
 * Rung 10b — STRANDS and the CURSOR: transcription as events. A `strand` is
 *   an agent that carries a sequence (pasted from a Strangschrift export). A
 *   CURSOR site `on<Gene>` holds a position on a strand of that type; a rule
 *   may ask what letter is under it (`on=T`) or whether it is past the end
 *   (`on=end`), and may attach it (`on=@1`), advance it (`on=+1`), release it
 *   (`on=-`) or, at the end of a strand, WRITE a letter (`out=+A`). Which
 *   letter answers which is DECLARED, four rules; Strangschrift's `transcribe`
 *   is the computed check. Bases arrive from an unmodelled pool — stated, and
 *   closed in 10c.
 * Rung 10s — the SWITCH. A signalling switch answers five questions: what
 *   holds it off, what turns it on, what turns it off, what it does while on,
 *   and which of those the fault broke. `switch <name> : holds A.s=state, on
 *   <rule>, off <rule>, does <rule>, fault <rule> breaks holds` DECLARES the
 *   roles; the core COMPUTES that each named rule can play its role (`on`
 *   moves the held site, `does` asks for it to have moved, `off` undoes what
 *   `does` did, the fault moves it with less than `on` needs) and reports the
 *   roles left unanswered as holes. Forced by the glossary's `stuck-at fault`.
 * ===================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Schaltwerk = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const BARE = "-";                                   // a site with nothing on it / no bond
  const IDENT = /^[A-Za-z_][A-Za-z0-9_']*$/;          // agent / site / rule names (Y1007, S523 are fine)
  const STATE = /^(-|(?![0-9]+$)[A-Za-z0-9_]+)$/;     // a site state: bare, or a token (not all digits — those are bond labels)
  const LABEL = /^\d+$/;                              // a bond label inside a rule: the same number = the same bond
  const BOUND = "bound";                              // rung 3: a link site that is bound to something, partner unnamed

  /* ---------------- small helpers ---------------- */

  // split on a separator at nesting depth 0 (parens, braces and brackets nest)
  function splitTop(s, sep) {
    const out = []; let depth = 0, cur = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === "(" || ch === "{" || ch === "[") depth++;
      else if (ch === ")" || ch === "}" || ch === "]") depth--;
      if (depth === 0 && s.startsWith(sep, i)) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
      cur += ch;
    }
    out.push(cur);
    return out.map(x => x.trim());
  }
  // how a site's value is stored on an instance:
  //   state site  →  "<state>"                 link site  →  "-" or "<id>.<site>" (the other end)
  //   dual site   →  "<state>" or "<state>@<id>.<site>"   (rung 5: a state AND a bond on one site)
  const isCursor = v => typeof v === "string" && v.includes("^");
  const isLink = v => typeof v === "string" && v.includes("#") && !v.includes("^");
  const cursorOf = v => isCursor(v) ? { strand: v.slice(0, v.indexOf("^")), pos: +v.slice(v.indexOf("^") + 1) } : null;
  const stateOf = v => (typeof v === "string" && v.includes("@")) ? v.slice(0, v.indexOf("@")) : (isLink(v) ? undefined : v);
  const linkOf = v => typeof v !== "string" || isCursor(v) ? BARE : v.includes("@") ? v.slice(v.indexOf("@") + 1) : isLink(v) ? v : BARE;
  const withState = (v, st) => { const l = linkOf(v); return l === BARE ? st : st + "@" + l; };
  const withLink = (v, l, kind) => kind === "link" ? l : (l === BARE ? stateOf(v) : stateOf(v) + "@" + l);
  const endKey = (id, site) => id + "." + site;
  const POLYMER = { dna: "ACGT", rna: "ACGU" };          // the letters a strand of each kind may hold

  /* ---------------- strands (rung 10b) ---------------- */

  // strand <Name> = dna|rna [<letters>]   an agent that carries a sequence. With letters, every
  // instance starts with them (paste them from a Strangschrift export — never retype a gene).
  // Without, the type is a strand that rules create empty and write.
  function parseStrand(name, body, ln, model, err) {
    if (!IDENT.test(name)) return err(`\`${name}\` is not a valid strand name`);
    if (model.agentsByName[name]) return err(`\`${name}\` is already declared`);
    const m = body.match(/^(dna|rna)\b\s*(.*)$/i);
    if (!m) return err(`strand \`${name}\` needs a polymer — write \`strand ${name} = dna <letters>\` or \`strand ${name} = rna\``);
    const polymer = m[1].toLowerCase();
    const seq = m[2].replace(/\s+/g, "").toUpperCase();
    const bad = [...seq].find(ch => !POLYMER[polymer].includes(ch));
    if (bad !== undefined) return err(`strand \`${name}\`: '${bad}' is not a ${polymer.toUpperCase()} letter (${[...POLYMER[polymer]].join(", ")})`);
    const agent = { name, kind: "strand", polymer, seq, sites: [], sitesByName: {}, line: ln };
    model.agents.push(agent); model.agentsByName[name] = agent;
  }

  /* ---------------- agents ---------------- */

  // agent <Name>
  // agent <Name> : <site>{<state>, <state>, …}, <site>[<Agent>.<site>, …], …
  // A STATE site lists its states; the first is the default. One listing `-` can be bare, and
  // its other states are GROUPS (a phosphate) — what rules move and conservation is checked over.
  // A LINK site (rung 2) lists which sites it may bind; it is bare or holds one bond.
  function parseAgent(name, spec, ln, model, err) {
    if (!IDENT.test(name)) return err(`\`${name}\` is not a valid agent name`);
    const existing = model.agentsByName[name];
    if (existing && existing.kind === "strand") return err(`\`${name}\` is a strand — a strand carries a sequence and has no sites (yet)`);
    if (existing && !(spec && spec.trim())) return err(`agent \`${name}\` is already declared — a second line must add sites`);
    const agent = existing || { name, sites: [], sitesByName: {}, line: ln };
    const added = [];      // sites this line declares; committed only if the whole line is good
    if (spec && spec.trim()) {
      for (const part of splitTop(spec, ",")) {
        if (!part) return err(`empty site in \`${name}\``);
        const cm = part.match(/^([^\s{[<]+)\s*<\s*([A-Za-z_][A-Za-z0-9_']*)\s*>$/);
        if (cm) {
          // rung 10b: a CURSOR site — holds a position on a strand of the named type
          const [, sname, strandType] = cm;
          if (!IDENT.test(sname)) return err(`\`${sname}\` is not a valid site name`);
          if (added.some(a => a.name === sname) || agent.sitesByName[sname]) return err(`site \`${sname}\` is declared twice on \`${name}\``);
          added.push({ name: sname, kind: "cursor", strand: strandType, default: BARE });
          continue;
        }
        const m = part.match(/^([^\s{[]+)\s*(?:\{([^}]*)\})?\s*(?:\[([^\]]*)\])?$/);
        if (!m || (m[2] === undefined && m[3] === undefined)) return err(`cannot read site \`${part}\` — write \`<site>{<state>, <state>}\`, \`<site>[<Agent>.<site>]\`, \`<site><Strand>\` (a cursor), or states and partners together`);
        const [, sname, statesSrc, partnersSrc] = m;
        if (!IDENT.test(sname)) return err(`\`${sname}\` is not a valid site name`);
        if (added.some(a => a.name === sname)) return err(`site \`${sname}\` is declared twice on \`${name}\``);
        let states = null, partners = null;
        if (statesSrc !== undefined) {
          states = statesSrc.split(",").map(x => x.trim()).filter(x => x.length);
          if (!states.length) return err(`site \`${sname}\` lists no states`);
          const bad = states.find(s => !STATE.test(s));
          if (bad) return err(`\`${bad}\` is not a valid state for site \`${sname}\` (a token, or \`-\` for bare; not a number)`);
          if (new Set(states).size !== states.length) return err(`site \`${sname}\` repeats a state`);
        }
        if (partnersSrc !== undefined) {
          const items = partnersSrc.split(",").map(x => x.trim()).filter(x => x.length);
          if (!items.length) return err(`link site \`${sname}\` names no partner — write \`${sname}[<Agent>.<site>]\``);
          partners = [];
          for (const it of items) {
            const pm = it.match(/^([^\s.]+)\.([^\s.]+)$/);
            if (!pm) return err(`\`${it}\` is not a partner — write \`<Agent>.<site>\``);
            partners.push({ agent: pm[1], site: pm[2] });
          }
        }
        let site;
        if (states && partners) {
          // a DUAL site: a group that can be gripped. It must be able to be bare — the grip is on the group.
          if (!states.includes(BARE)) return err(`dual site \`${sname}\` must list \`-\` among its states — a grip needs a group to grip, and a group that cannot leave is a constant`);
          site = { name: sname, kind: "dual", states, default: states[0], group: true, partners };
        } else if (states) site = { name: sname, kind: "state", states, default: states[0], group: states.includes(BARE) };
        else site = { name: sname, kind: "link", partners, default: BARE };
        // rung 6: completing a site declared earlier — a state site gains partners (or a link site gains
        // states) and becomes dual. The same kind twice is a duplicate.
        const prior = agent.sitesByName[sname];
        if (prior) {
          if (prior.kind === "state" && site.kind === "link") {
            if (!prior.states.includes(BARE)) return err(`\`${name}.${sname}\` cannot be gripped — it has no bare state (its states are ${prior.states.join(", ")})`);
            added.push({ name: sname, merge: prior, into: { kind: "dual", partners: site.partners, group: true } });
          } else if (prior.kind === "link" && site.kind === "state") {
            if (!site.states.includes(BARE)) return err(`\`${name}.${sname}\` is a grip — its states must include \`-\``);
            added.push({ name: sname, merge: prior, into: { kind: "dual", states: site.states, default: site.states[0], group: true } });
          } else return err(`site \`${sname}\` is already declared on \`${name}\``);
          continue;
        }
        added.push(site);
      }
    }
    // a bad site drops the whole line; what was declared before stands
    for (const a of added) {
      if (a.merge) Object.assign(a.merge, a.into);
      else { agent.sites.push(a); agent.sitesByName[a.name] = a; }
    }
    if (!existing) { model.agents.push(agent); model.agentsByName[name] = agent; }
  }

  // after all lines: every declared partner must exist, be a link site, and name us back (a lock and a key)
  function checkPartners(model) {
    for (const a of model.agents) for (const s of a.sites) {
      if (s.kind === "cursor") {
        const t = model.agentsByName[s.strand];
        if (!t) model.errors.push({ line: a.line, message: `\`${a.name}.${s.name}\` is a cursor on \`${s.strand}\`, but there is no strand \`${s.strand}\`` });
        else if (t.kind !== "strand") model.errors.push({ line: a.line, message: `\`${a.name}.${s.name}\` is a cursor on \`${s.strand}\`, which is not a strand` });
        continue;
      }
      if (s.kind !== "link") continue;
      for (const p of s.partners) {
        const other = model.agentsByName[p.agent];
        const osite = other && other.sitesByName[p.site];
        const err = m => model.errors.push({ line: a.line, message: m });
        if (!other) { err(`\`${a.name}.${s.name}\` may bind \`${p.agent}.${p.site}\`, but there is no agent \`${p.agent}\``); continue; }
        if (!osite || osite.kind === "state" || osite.kind === "cursor") { err(`\`${a.name}.${s.name}\` may bind \`${p.agent}.${p.site}\`, but that is not a link site`); continue; }
        if (!osite.partners.some(q => q.agent === a.name && q.site === s.name))
          err(`\`${a.name}.${s.name}\` may bind \`${p.agent}.${p.site}\`, but \`${p.agent}.${p.site}\` does not list \`${a.name}.${s.name}\` — a bond is declared from both ends`);
      }
    }
    model.errors.sort((x, y) => x.line - y.line);
  }
  const mayBind = (model, a, s, b, t) => model.agentsByName[a].sitesByName[s].partners.some(p => p.agent === b && p.site === t);

  /* ---------------- patterns ---------------- */

  // <Name>  or  <Name>(site=state, link=1, link=-, …)
  // a state site takes one of its states; a link site takes `-` (unbound) or a bond label
  function parsePattern(src, model, err, where, isRhs) {
    const m = src.match(/^([^\s(]+)\s*(?:\(([^)]*)\))?$/);
    if (!m) { err(`cannot read \`${src}\`${where} — write \`Agent\` or \`Agent(site=state, …)\``); return null; }
    const [, aname, inner] = m;
    const agent = model.agentsByName[aname];
    if (!agent) { err(`unknown agent \`${aname}\`${where}`); return null; }
    const sites = {}, bonds = {}, cursors = {};
    if (agent.kind === "strand" && inner !== undefined && inner.trim()) { err(`a strand has no sites — write \`${aname}\` alone${where}`); return null; }
    if (inner !== undefined && inner.trim()) {
      for (const kv of inner.split(",").map(x => x.trim()).filter(x => x.length)) {
        const km = kv.match(/^([^\s=]+)\s*=\s*(\S+)$/);
        if (!km) { err(`cannot read \`${kv}\` in \`${aname}(…)\`${where} — write \`site=state\``); return null; }
        const [, sname, v] = km;
        const site = agent.sitesByName[sname];
        if (!site) { err(`agent \`${aname}\` has no site \`${sname}\`${where}`); return null; }
        if (sname in sites || sname in bonds || sname in cursors) { err(`site \`${sname}\` is set twice in \`${aname}(…)\`${where}`); return null; }
        if (site.kind === "cursor") {
          // left: `-` free, `end` past the last letter, a letter = what is under the cursor.
          // right: `-` release, `@1` attach at the first position, `+1` advance, `+A` write A at the end.
          const strandType = model.agentsByName[site.strand];
          const letters = strandType && strandType.kind === "strand" ? POLYMER[strandType.polymer] : "ACGTU";
          let c;
          if (v === BARE) c = { kind: "free" };
          else if (v === "end") c = { kind: "end" };
          else if (/^[A-Za-z]$/.test(v) && letters.includes(v.toUpperCase())) c = { kind: "base", letter: v.toUpperCase() };
          else if (v === "@1") c = { kind: "attach" };
          else if (v === "+1") c = { kind: "advance" };
          else if (/^\+[A-Za-z]$/.test(v) && letters.includes(v[1].toUpperCase())) c = { kind: "write", letter: v[1].toUpperCase() };
          else { err(`\`${aname}.${sname}\` is a cursor — write \`${sname}=-\`, \`${sname}=end\` or a letter (${[...letters].join("/")}) to ask; \`${sname}=@1\`, \`${sname}=+1\`, \`${sname}=+A\` or \`${sname}=-\` to act${where}`); return null; }
          if (isRhs && (c.kind === "end" || c.kind === "base")) { err(`\`${aname}.${sname}=${v}\` asks a question; on the right of -> a cursor acts (\`@1\`, \`+1\`, \`+A\`, \`-\`)${where}`); return null; }
          if (!isRhs && (c.kind === "attach" || c.kind === "advance" || c.kind === "write")) { err(`\`${aname}.${sname}=${v}\` acts; on the left of -> a cursor asks (\`-\`, \`end\`, a letter)${where}`); return null; }
          cursors[sname] = c;
          continue;
        }
        if (site.kind === "state") {
          if (!site.states.includes(v)) { err(`site \`${aname}.${sname}\` cannot be \`${v}\` — its states are ${site.states.join(", ")}${where}`); return null; }
          sites[sname] = v;
        } else if (site.kind === "dual") {
          // <state>, <state>:<bond>, or :<bond>  — the state part and the grip part of one site
          const colon = v.indexOf(":");
          const sp = colon < 0 ? v : v.slice(0, colon), bp = colon < 0 ? null : v.slice(colon + 1);
          if (sp) { if (!site.states.includes(sp)) { err(`site \`${aname}.${sname}\` cannot be \`${sp}\` — its states are ${site.states.join(", ")}${where}`); return null; } sites[sname] = sp; }
          if (bp !== null) { if (bp !== BARE && bp !== BOUND && !LABEL.test(bp)) { err(`the grip on \`${aname}.${sname}\` is \`-\`, \`bound\` or a bond label, not \`${bp}\`${where}`); return null; } bonds[sname] = bp; }
          if (!sp && bp === null) { err(`empty value for \`${aname}.${sname}\`${where}`); return null; }
          if (sp === BARE && bp === null && !isRhs) bonds[sname] = BARE;   // on the left, bare implies ungripped (no group, no grip); on the right the law checks it
        } else {
          if (v !== BARE && v !== BOUND && !LABEL.test(v)) { err(`\`${aname}.${sname}\` is a link site — write \`${sname}=-\` (unbound), \`${sname}=1\` (a bond label) or \`${sname}=bound\` (bound to something)${where}`); return null; }
          bonds[sname] = v;
        }
      }
    }
    return { agent: aname, sites, bonds, cursors };
  }

  // the bonds a side declares: label → the two ends; each label exactly twice, ends compatible
  function sideBonds(pats, model, err, which) {
    const byLabel = {};
    pats.forEach((p, idx) => { for (const [site, v] of Object.entries(p.bonds)) if (v !== BARE && v !== BOUND) (byLabel[v] = byLabel[v] || []).push({ idx, agent: p.agent, site }); });
    const out = {};
    for (const [label, ends] of Object.entries(byLabel)) {
      if (ends.length !== 2) { err(`bond label \`${label}\` appears ${ends.length === 1 ? "once" : ends.length + " times"} ${which} — a bond has exactly two ends`); return null; }
      const [a, b] = ends;
      if (a.idx === b.idx && a.site === b.site) { err(`bond \`${label}\` ties a site to itself ${which}`); return null; }
      if (!mayBind(model, a.agent, a.site, b.agent, b.site)) { err(`\`${a.agent}.${a.site}\` is not declared to bind \`${b.agent}.${b.site}\` (bond \`${label}\` ${which})`); return null; }
      out[label] = [a, b];
    }
    return out;
  }

  /* ---------------- rules ---------------- */

  // rule <name> : <pattern> + <pattern> … -> <pattern> + <pattern> …
  // The right side lists the SAME agents in the SAME order; states change and bare sites bind.
  // A site set on the right must be constrained on the left, so the rule says what it consumes.
  function parseRule(name, body, ln, model, err) {
    if (!IDENT.test(name)) return err(`\`${name}\` is not a valid rule name`);
    if (model.rules.some(r => r.name === name)) return err(`rule \`${name}\` is already declared`);
    const sides = splitTop(body, "->");
    if (sides.length !== 2) return err(`a rule needs exactly one \`->\``);
    const lhs = splitTop(sides[0], "+").map(p => parsePattern(p, model, err, ` (left of ->)`));
    const rhsSrc = splitTop(sides[1], "+");
    if (lhs.includes(null)) return;
    if (!lhs.length || !rhsSrc.length) return err(`a rule needs agents on both sides`);
    if (rhsSrc.length < lhs.length) return err(`rule \`${name}\` has fewer agents on the right than on the left — an agent that goes is written \`-${lhs[rhsSrc.length].agent}\` in its place`);
    // rung 9: `-Name` in the left's position = that agent is DESTROYED. Its placeholder shows every
    // link site bare and every group site bare, so the machinery below demands its bonds be broken
    // and its groups be sent somewhere.
    const rhs = rhsSrc.map((src, i) => {
      const gm = src.match(/^-\s*([A-Za-z_][A-Za-z0-9_']*)$/);
      if (!gm) return parsePattern(src, model, err, ` (right of ->)`, true);
      if (i >= lhs.length) { err(`\`-${gm[1]}\` (right of ->) has no agent on the left to destroy — a destroyed agent is written in its left-side position`); return null; }
      if (gm[1] !== lhs[i].agent) { err(`\`-${gm[1]}\` stands where the left has ${lhs[i].agent} — write \`-${lhs[i].agent}\``); return null; }
      const agent = model.agentsByName[gm[1]];
      if (agent.kind === "strand") { err(`\`-${gm[1]}\`: destroying a strand is not in the language yet (a later rung)`); return null; }
      const sites = {}, bonds = {}, cursors = {};
      for (const st of agent.sites) { if (st.kind === "cursor") { cursors[st.name] = { kind: "free" }; continue; } if (st.kind !== "link" && st.group) sites[st.name] = BARE; if (st.kind !== "state") bonds[st.name] = BARE; }
      return { agent: gm[1], sites, bonds, cursors, destroyed: true };
    });
    if (rhs.includes(null)) return;
    if (lhs.some((p, i) => p.agent !== rhs[i].agent)) {
      return err(`the agents on the left must reappear on the right in the same order; agents created by the rule go AFTER them (left: ${lhs.map(p => p.agent).join(" + ")}; right: ${rhs.map(p => p.agent).join(" + ")})`);
    }
    const destroys = rhs.map((p, i) => p.destroyed ? { idx: i, agent: p.agent } : null).filter(Boolean);
    // rung 8: agents on the right beyond the left's count are CREATED
    const creates = rhs.slice(lhs.length).map((p, k) => ({ idx: lhs.length + k, agent: p.agent, sites: p.sites }));
    for (const c of creates) {
      const agent = model.agentsByName[c.agent];
      if (agent.kind === "strand" && agent.seq.length) return err(`rule \`${name}\` creates a ${c.agent} with its letters — a strand with a sequence is not made from nothing; only an empty strand type (\`strand ${c.agent} = ${agent.polymer}\`) can be created, and written`);
      if (Object.keys(rhs[c.idx].bonds).length) return err(`rule \`${name}\` creates a ${c.agent} already bound — an agent is born unbound; bind it in a later rule`);
      for (const [sname, v] of Object.entries(c.sites)) {
        const site = agent.sitesByName[sname];
        if (site.group && v !== BARE) return err(`rule \`${name}\` creates a ${c.agent} carrying ${v} on ${sname} — a group must come from somewhere; an agent is born bare`);
      }
      for (const site of agent.sites) if (site.group && !(site.name in c.sites) && site.default !== BARE)
        return err(`rule \`${name}\` creates a ${c.agent} whose ${site.name} defaults to ${site.default} — say \`${site.name}=-\`: an agent is born bare`);
    }
    const lb = sideBonds(lhs, model, err, "left of ->"), rb = sideBonds(rhs, model, err, "right of ->");
    if (!lb || !rb) return;
    // the end a side puts a link site at: "-" or "idx.site" of its partner
    const endOf = (bondsOf, sideBondMap, idx, site) => {
      const v = bondsOf[idx].bonds[site];
      if (v === undefined) return undefined;
      if (v === BARE || v === BOUND) return v;
      const [a, b] = sideBondMap[v]; const o = a.idx === idx && a.site === site ? b : a;
      return o.idx + "." + o.site;
    };
    // what changes, per agent and site
    const changes = [];     // state changes
    const binds = [];       // new bonds (each once)
    const unbinds = [];     // broken bonds (each once; rung 4)
    for (let i = 0; i < lhs.length; i++) {
      const agent = model.agentsByName[lhs[i].agent];
      for (const [sname, to] of Object.entries(rhs[i].sites)) {
        if (!(sname in lhs[i].sites)) return err(rhs[i].destroyed
          ? `rule \`${name}\` destroys a ${lhs[i].agent} without saying what its ${sname} carries — a destroyed agent's groups must go somewhere; write \`${sname}=-\` or move the group in this rule`
          : `\`${lhs[i].agent}.${sname}\` is set on the right but unconstrained on the left — say what state it starts in`);
        const from = lhs[i].sites[sname];
        if (from !== to) changes.push({ idx: i, agent: agent.name, site: sname, from, to, group: agent.sitesByName[sname].group });
      }
      for (const sname of Object.keys(rhs[i].bonds)) {
        const before = endOf(lhs, lb, i, sname), after = endOf(rhs, rb, i, sname);
        if (before === undefined) return err(rhs[i].destroyed
          ? `rule \`${name}\` destroys a ${lhs[i].agent} without saying whether its ${sname} is bound — a destroyed agent takes no bonds with it; write \`${sname}=-\` or name the bond`
          : `\`${lhs[i].agent}.${sname}\` is bound on the right but unconstrained on the left — say whether it starts bare (\`${sname}=-\`)`);
        if (before === BOUND && rhs[i].destroyed) return err(`rule \`${name}\` destroys a ${lhs[i].agent} whose ${sname} is only known as \`bound\` — name the bond so it can be broken`);
        if (before === after) continue;
        if (after === BOUND) return err(`\`${lhs[i].agent}.${sname}\` cannot be set to \`bound\` — a rule that binds names the partner with a label`);
        if (before === BOUND) return err(`rule \`${name}\` changes a bond it only knows as \`bound\` — name the partner with a label`);
        if (after === BARE) {
          // breaking: the other end must be shown bare on the right too — a bond is broken from both ends
          const [j, t] = before.split("."); const jn = +j;
          if (rhs[jn].bonds[t] !== BARE) return err(`rule \`${name}\` breaks the bond on \`${lhs[i].agent}.${sname}\` but \`${lhs[jn].agent}.${t}\`, its other end, is not shown bare (\`${t}=-\`) on the right`);
          if (!unbinds.some(b => b.a.idx === jn && b.a.site === t && b.b.idx === i && b.b.site === sname))
            unbinds.push({ a: { idx: i, agent: agent.name, site: sname }, b: { idx: jn, agent: lhs[jn].agent, site: t } });
          continue;
        }
        if (before !== BARE) return err(`rule \`${name}\` moves the bond on \`${lhs[i].agent}.${sname}\` to a new partner in one step — break it, then bind`);
        const [j, t] = after.split("."); const jn = +j;
        if (!binds.some(b => (b.a.idx === jn && b.a.site === t && b.b.idx === i && b.b.site === sname)))
          binds.push({ a: { idx: i, agent: agent.name, site: sname }, b: { idx: jn, agent: lhs[jn].agent, site: t } });
      }
    }
    // rung 10b: cursor moves. Each effect needs the matching question on the left.
    const moves = [];
    const strandIdx = type => [...lhs.map((p, i) => ({ p, i })), ...creates.map(c => ({ p: { agent: c.agent }, i: c.idx }))].filter(x => x.p.agent === type).map(x => x.i);
    for (let i = 0; i < lhs.length; i++) {
      const agent = model.agentsByName[lhs[i].agent];
      for (const [sname, eff] of Object.entries(rhs[i].cursors || {})) {
        const site = agent.sitesByName[sname];
        const q = lhs[i].cursors[sname];
        if (!q) return err(rhs[i].destroyed
          ? `rule \`${name}\` destroys a ${agent.name} without saying where its cursor ${sname} is — release it first (\`${sname}=-\` on both sides)`
          : `\`${agent.name}.${sname}\` acts on the right but asks nothing on the left — say \`${sname}=-\`, \`${sname}=end\` or a letter`);
        if (eff.kind === "free" && q.kind === "free") continue;                       // free stays free
        if (eff.kind === "free") { moves.push({ idx: i, agent: agent.name, site: sname, effect: "release" }); continue; }
        if (eff.kind === "attach") {
          if (q.kind !== "free") return err(`\`${agent.name}.${sname}=@1\` attaches a cursor that is not free — release it first`);
          const cands = strandIdx(site.strand);
          if (cands.length !== 1) return err(`\`${agent.name}.${sname}=@1\`: the rule must hold exactly one ${site.strand} to attach to (it holds ${cands.length})`);
          moves.push({ idx: i, agent: agent.name, site: sname, effect: "attach", strandIdx: cands[0], strand: site.strand }); continue;
        }
        if (eff.kind === "advance") {
          if (q.kind !== "base") return err(`\`${agent.name}.${sname}=+1\` advances past a letter — ask for one on the left (\`${sname}=A\` …), not \`${q.kind === "end" ? "end" : "-"}\``);
          moves.push({ idx: i, agent: agent.name, site: sname, effect: "advance" }); continue;
        }
        if (eff.kind === "write") {
          if (q.kind !== "end") return err(`\`${agent.name}.${sname}=+${eff.letter}\` writes at the end of a strand — ask \`${sname}=end\` on the left`);
          moves.push({ idx: i, agent: agent.name, site: sname, effect: "write", letter: eff.letter, strand: site.strand }); continue;
        }
      }
    }
    // a new bond must be new at BOTH ends: the other end must be constrained `-` on the left too
    for (const b of binds) for (const e of [b.a, b.b]) {
      if (lhs[e.idx].bonds[e.site] !== BARE) return err(`rule \`${name}\` binds \`${e.agent}.${e.site}\`, which is not shown bare (\`${e.site}=-\`) on the left`);
    }
    // the dual-site law: no group, no grip (rung 5)
    for (let i = 0; i < lhs.length; i++) {
      const agent = model.agentsByName[lhs[i].agent];
      for (const site of agent.sites) {
        if (site.kind !== "dual") continue;
        const s = site.name;
        const stAfter = s in rhs[i].sites ? rhs[i].sites[s] : lhs[i].sites[s];
        const bAfter = s in rhs[i].bonds ? rhs[i].bonds[s] : lhs[i].bonds[s];
        const bindsHere = binds.some(b => (b.a.idx === i && b.a.site === s) || (b.b.idx === i && b.b.site === s));
        if (bindsHere && stAfter === undefined) return err(`rule \`${name}\` grips \`${agent.name}.${s}\` without saying what is there — a grip needs a group (write \`${s}=P:-\` on the left)`);
        if (bindsHere && stAfter === BARE) return err(`rule \`${name}\` grips \`${agent.name}.${s}\` while it is bare — no group, no grip`);
        if (s in rhs[i].sites && rhs[i].sites[s] === BARE) {
          if (bAfter === undefined) return err(`rule \`${name}\` strips \`${agent.name}.${s}\` without saying whether it is gripped — write \`${s}=${lhs[i].sites[s] || "P"}:-\` (free) or name the grip and break it`);
          if (bAfter !== BARE) return err(`rule \`${name}\` strips \`${agent.name}.${s}\` but leaves it gripped — no group, no grip: break the bond in the same rule`);
        }
      }
    }
    if (!changes.length && !binds.length && !unbinds.length && !creates.length && !destroys.length && !moves.length) return err(`rule \`${name}\` changes nothing`);
    // COMPUTED: conservation of groups. A group that leaves a site must arrive on another.
    const removed = {}, added = {};
    for (const c of changes) {
      if (!c.group) continue;
      if (c.from !== BARE) (removed[c.from] = removed[c.from] || []).push(c);
      if (c.to !== BARE) (added[c.to] = added[c.to] || []).push(c);
    }
    const transfers = [];
    for (const label of new Set([...Object.keys(removed), ...Object.keys(added)])) {
      const out = removed[label] || [], inn = added[label] || [];
      if (out.length < inn.length) return err(`rule \`${name}\` creates a ${label} from nothing (${out.length} leave, ${inn.length} arrive) — a group must come from somewhere`);
      if (out.length > inn.length) return err(`rule \`${name}\` loses a ${label} (${out.length} leave, ${inn.length} arrive) — a group must go somewhere${destroys.length ? " (a destroyed agent's groups too: send them to water, or to a site that stays)" : ""}`);
      out.forEach((o, k) => transfers.push({ group: label, from: { idx: o.idx, agent: o.agent, site: o.site }, to: { idx: inn[k].idx, agent: inn[k].agent, site: inn[k].site } }));
    }
    const transferred = new Set();
    transfers.forEach(t => { transferred.add(t.from.idx + "." + t.from.site); transferred.add(t.to.idx + "." + t.to.site); });
    const sets = changes.filter(c => !transferred.has(c.idx + "." + c.site));
    const touched = new Set([...changes.map(c => c.idx), ...binds.flatMap(b => [b.a.idx, b.b.idx]), ...unbinds.flatMap(b => [b.a.idx, b.b.idx]), ...creates.map(c => c.idx), ...destroys.map(d => d.idx), ...moves.map(m => m.idx), ...moves.filter(m => m.effect === "attach").map(m => m.strandIdx)]);
    // COMPUTED: context — agents the rule needs but leaves as they are (a catalyst, a scaffold, a receptor)
    const context = lhs.map((p, i) => i).filter(i => !touched.has(i)).map(i => ({ idx: i, agent: lhs[i].agent }));
    model.rules.push({ name, lhs, rhs, lhsBonds: lb, changes, transfers, sets, binds, unbinds, creates, destroys, moves, context, line: ln });
  }

  /* ---------------- factors (rung 7) ---------------- */

  // factor <Name> = <pattern> + <pattern> …    a named complex — DECLARED. Its count in a state is COMPUTED
  // (the matching rules use), each distinct set of molecules once. The name is what Strangschrift sees.
  function parseFactor(name, body, ln, model, err) {
    if (!IDENT.test(name)) return err(`\`${name}\` is not a valid factor name`);
    if (model.factors.some(f => f.name === name)) return err(`factor \`${name}\` is already declared`);
    const pats = splitTop(body, "+").map(p => parsePattern(p, model, err, ` (in factor ${name})`));
    if (pats.includes(null)) return;
    if (!pats.length) return err(`factor \`${name}\` names no agents`);
    const bonds = sideBonds(pats, model, err, `in factor ${name}`);
    if (!bonds) return;
    model.factors.push({ name, pats, bonds, line: ln });
  }

  /* ---------------- switches (rung 10s) ---------------- */

  // switch <name> : holds <Agent>.<site>=<state>, on <rule>, off <rule>, does <rule>, fault <rule> breaks holds
  // The roles are DECLARED. That each rule can play its role is COMPUTED from the rules
  // themselves; a role left out is a hole, reported, never silently filled.
  const ROLES = ["holds", "on", "off", "does", "fault"];
  function parseSwitch(name, body, ln, model, err) {
    if (!IDENT.test(name)) return err(`\`${name}\` is not a valid switch name`);
    if (model.switches.some(w => w.name === name)) return err(`switch \`${name}\` is already declared`);
    const sw = { name, holds: null, on: null, off: null, does: null, fault: null, line: ln };
    for (const part of splitTop(body, ",")) {
      const m = part.trim().match(/^(\w+)\s+(.*)$/);
      if (!m || !ROLES.includes(m[1])) return err(`switch \`${name}\`: \`${part.trim()}\` — expected one of ${ROLES.map(r => r + " …").join(", ")}`);
      const role = m[1], val = m[2].trim();
      if (sw[role] !== null) return err(`switch \`${name}\` names \`${role}\` twice`);
      if (role === "holds") {
        const h = val.match(/^([^\s.]+)\.([^\s=]+)=(\S+)$/);
        if (!h) return err(`switch \`${name}\`: holds wants \`Agent.site=state\`, got \`${val}\``);
        const agent = model.agentsByName[h[1]];
        if (!agent) return err(`switch \`${name}\`: unknown agent \`${h[1]}\``);
        const site = agent.sites.find(x => x.name === h[2]);
        if (!site) return err(`switch \`${name}\`: agent ${h[1]} has no site \`${h[2]}\``);
        if (site.kind !== "state" && site.kind !== "dual") return err(`switch \`${name}\`: ${h[1]}.${h[2]} is a ${site.kind} site — a switch is held by a STATE`);
        if (!site.states.includes(h[3])) return err(`switch \`${name}\`: ${h[1]}.${h[2]} has no state \`${h[3]}\` (states: ${site.states.join(", ")})`);
        sw.holds = { agent: h[1], site: h[2], state: h[3] };
        continue;
      }
      if (role === "fault") {
        const f = val.match(/^(\S+)\s+breaks\s+(\w+)$/);
        if (!f) return err(`switch \`${name}\`: fault wants \`<rule> breaks holds\`, got \`${val}\``);
        if (f[2] !== "holds") return err(`switch \`${name}\`: \`breaks ${f[2]}\` is not in the language yet — only \`breaks holds\` (a brake that lets go) is checked; a missing off-input (pfcp) is the example expected to force the next one`);
        sw.fault = { rule: f[1], breaks: f[2] };
        continue;
      }
      sw[role] = { rule: val };
    }
    if (!sw.holds) return err(`switch \`${name}\` says nothing about what holds it off — \`holds Agent.site=state\` is required`);
    const H = sw.holds;
    const ruleOf = (role) => {
      const r = model.rules.find(x => x.name === sw[role].rule);
      if (!r) err(`switch \`${name}\`: ${role} names rule \`${sw[role].rule}\`, which is not declared`);
      return r || null;
    };
    const movesHold = r => r.changes.some(c => c.agent === H.agent && c.site === H.site && c.from === H.state && c.to !== H.state);
    // COMPUTED: each named rule must be able to play its role
    const on = sw.on && ruleOf("on");
    if (on && !movesHold(on)) return err(`switch \`${name}\`: \`${on.name}\` does not move ${H.agent}.${H.site} off \`${H.state}\` — it cannot be what turns the switch on`);
    const does = sw.does && ruleOf("does");
    if (does && !does.lhs.some(p => p.agent === H.agent && H.site in p.sites && p.sites[H.site] !== H.state))
      return err(`switch \`${name}\`: \`${does.name}\` never asks whether ${H.agent}.${H.site} has left \`${H.state}\` — the hold gates nothing`);
    const off = sw.off && ruleOf("off");
    if (off) {
      const reholds = off.changes.some(c => c.agent === H.agent && c.site === H.site && c.to === H.state);
      const undoes = does && off.changes.some(c => does.changes.some(d => d.agent === c.agent && d.site === c.site && d.from === c.to && d.to === c.from));
      if (!reholds && !undoes) return err(`switch \`${name}\`: \`${off.name}\` neither puts ${H.agent}.${H.site} back to \`${H.state}\` nor undoes anything \`${sw.does ? sw.does.rule : "does"}\` did — it cannot be what turns the switch off`);
    }
    const fault = sw.fault && ruleOf("fault");
    if (fault) {
      if (!movesHold(fault)) return err(`switch \`${name}\`: \`${fault.name}\` does not move ${H.agent}.${H.site} off \`${H.state}\` — it breaks nothing the switch holds`);
      if (!on) return err(`switch \`${name}\`: a fault that breaks holds needs an \`on\` rule to be compared with`);
      if (fault.lhs.length >= on.lhs.length) return err(`switch \`${name}\`: \`${fault.name}\` needs ${fault.lhs.length} agent(s), \`${on.name}\` needs ${on.lhs.length} — the fault does not bypass the trigger`);
    }
    if (model.errors.some(e => e.line === ln)) return;
    sw.holes = ["on", "off", "does"].filter(r => !sw[r]);
    model.switches.push(sw);
  }

  /* ---------------- the mix ---------------- */

  // mix : <pattern> * <n>, <pattern>, …     (the initial population; unmentioned sites take their default)
  function parseMix(body, ln, model, err) {
    if (model.mix) return err(`only one \`mix\` per model`);
    const entries = [];
    for (const part of splitTop(body, ",")) {
      if (!part) { err(`empty entry in mix`); continue; }
      const m = part.match(/^(.*?)(?:\s*\*\s*(\d+))?$/);
      const pat = parsePattern(m[1].trim(), model, err, ` (in mix)`);
      if (!pat) continue;
      if (Object.values(pat.bonds).some(v => v !== BARE)) { err(`\`${part}\` — the mix starts unbound; bonds are made by rules`); continue; }
      const count = m[2] === undefined ? 1 : parseInt(m[2], 10);
      if (!(count >= 1)) { err(`\`${part}\` — count must be a positive integer`); continue; }
      entries.push({ pattern: pat, count });
    }
    model.mix = { entries, line: ln };
  }

  /* ---------------- parse ---------------- */

  function parseModel(src) {
    const model = { agents: [], agentsByName: {}, rules: [], factors: [], switches: [], mix: null, errors: [] };
    // a line that starts with `->` continues the rule above it (a long rule reads better split at the arrow)
    const lines = [];
    String(src || "").split(/\r?\n/).forEach((raw, i) => {
      const line = raw.replace(/#.*$/, "").trim();
      if (line.startsWith("->") && lines.length) { const prev = lines[lines.length - 1]; prev.line += " " + line; return; }
      lines.push({ ln: i + 1, line });
    });
    lines.forEach(({ ln, line }) => {
      if (!line) return;
      const err = message => model.errors.push({ line: ln, message });
      let m;
      if ((m = line.match(/^agent\s+([^\s:]+)\s*(?::\s*(.*))?$/))) return parseAgent(m[1], m[2], ln, model, err);
      if ((m = line.match(/^rule\s+([^\s:]+)\s*:\s*(.*)$/))) return parseRule(m[1], m[2], ln, model, err);
      if ((m = line.match(/^mix\s*:\s*(.*)$/))) return parseMix(m[1], ln, model, err);
      if ((m = line.match(/^factor\s+([^\s=]+)\s*=\s*(.*)$/))) return parseFactor(m[1], m[2], ln, model, err);
      if ((m = line.match(/^strand\s+([^\s=]+)\s*=\s*(.*)$/))) return parseStrand(m[1], m[2], ln, model, err);
      if ((m = line.match(/^switch\s+([^\s:]+)\s*:\s*(.*)$/))) return parseSwitch(m[1], m[2], ln, model, err);
      err(`cannot read this line — expected \`agent …\`, \`strand …\`, \`rule …\`, \`factor …\`, \`switch …\` or \`mix : …\``);
    });
    checkPartners(model);
    return model;
  }

  /* ---------------- the token game (COMPUTED) ---------------- */

  // the starting state: one instance per counted entry, ids numbered per agent type
  function initialState(model) {
    const instances = []; const counters = {};
    if (model.mix) for (const { pattern, count } of model.mix.entries) {
      const agent = model.agentsByName[pattern.agent];
      for (let k = 0; k < count; k++) {
        counters[agent.name] = (counters[agent.name] || 0) + 1;
        const sites = {};
        for (const s of agent.sites) sites[s.name] = s.name in pattern.sites ? pattern.sites[s.name] : s.default;
        const inst = { id: `${agent.name}#${counters[agent.name]}`, agent: agent.name, sites };
        if (agent.kind === "strand") inst.seq = agent.seq;
        instances.push(inst);
      }
    }
    return { instances, step: 0, trace: [], counters };
  }

  // does an instance fit a pattern's agent, states and bare-bond constraints? (bonds between patterns are checked as they close)
  const cursorAnswers = (byId, v, q) => {
    const c = cursorOf(v);
    if (q.kind === "free") return !c;
    if (!c) return false;
    const strand = byId[c.strand]; if (!strand) return false;
    if (q.kind === "end") return c.pos > strand.seq.length;
    return strand.seq[c.pos - 1] === q.letter;                               // q.kind === "base"
  };
  const matchesLocal = (inst, pat, byId) => inst.agent === pat.agent
    && Object.entries(pat.sites).every(([s, v]) => stateOf(inst.sites[s]) === v)
    && Object.entries(pat.bonds).every(([s, v]) => v === BARE ? linkOf(inst.sites[s]) === BARE : v === BOUND ? linkOf(inst.sites[s]) !== BARE : true)
    && Object.entries(pat.cursors || {}).every(([s, q]) => cursorAnswers(byId, inst.sites[s], q));

  // the concrete changes a firing would make — two firings with the same signature are the same event
  function concreteChanges(rule, ids) {
    const sets = rule.changes.map(c => `${ids[c.idx]}.${c.site}:${c.from}>${c.to}`);
    const bonds = rule.binds.map(b => "+" + [endKey(ids[b.a.idx], b.a.site), endKey(ids[b.b.idx], b.b.site)].sort().join("~"));
    const broken = rule.unbinds.map(b => "-" + [endKey(ids[b.a.idx], b.a.site), endKey(ids[b.b.idx], b.b.site)].sort().join("~"));
    const born = rule.creates.map(c => "*" + c.agent);
    const gone = rule.destroys.map(d => "-" + ids[d.idx]);
    const moved = rule.moves.map(mv => `${ids[mv.idx]}.${mv.site}:${mv.effect}${mv.letter || ""}${mv.effect === "attach" ? ">" + (ids[mv.strandIdx] || "new") : ""}`);
    return [...sets, ...bonds, ...broken, ...born, ...gone, ...moved].sort().join("|");
  }

  // every injective matching of a list of patterns (with their bonds) into the mix; `each(ids)` sees each one
  function matchPatterns(state, pats, bonds, each) {
    const byId = Object.fromEntries(state.instances.map(x => [x.id, x]));
    // bonds that close at pattern i (both ends assigned once i is), as [i, site, j, site]
    const closing = pats.map(() => []);
    for (const [a, b] of Object.values(bonds)) { const [p, q] = a.idx >= b.idx ? [a, b] : [b, a]; closing[p.idx].push([p, q]); }
    const pick = (i, chosen) => {
      if (i === pats.length) { each(chosen); return; }
      for (const inst of state.instances) {
        if (chosen.includes(inst.id) || !matchesLocal(inst, pats[i], byId)) continue;
        chosen.push(inst.id);
        const ok = closing[i].every(([p, q]) => linkOf(byId[chosen[p.idx]].sites[p.site]) === endKey(chosen[q.idx], q.site));
        if (ok) pick(i + 1, chosen);
        chosen.pop();
      }
    };
    pick(0, []);
  }

  // every enabled firing: an injective matching of a rule's left side into the mix, bonds included
  function enabled(model, state) {
    const out = [];
    model.rules.forEach((rule, ruleIndex) => {
      const seen = new Set();
      matchPatterns(state, rule.lhs, rule.lhsBonds, chosen => {
        const sig = concreteChanges(rule, chosen);
        if (seen.has(sig)) return;
        seen.add(sig); out.push({ rule: rule.name, ruleIndex, instances: chosen.slice() });
      });
    });
    return out;
  }

  // rung 7: how many of each declared factor the mix holds — each distinct SET of molecules once
  // (a symmetric pair matched both ways round is one complex), with the sets themselves
  function factors(model, state) {
    return model.factors.map(f => {
      const sets = new Map();
      matchPatterns(state, f.pats, f.bonds, chosen => { const k = chosen.slice().sort().join("+"); if (!sets.has(k)) sets.set(k, chosen.slice().sort()); });
      return { name: f.name, count: sets.size, sets: [...sets.values()] };
    });
  }

  // is this exact firing enabled now? (used by fire, so the core never fakes a step)
  const isEnabled = (model, state, firing) => enabled(model, state).some(f => f.ruleIndex === firing.ruleIndex && f.instances.join() === firing.instances.join());

  // fire one firing: a new state (the old one is untouched) plus the concrete events
  function fire(model, state, firing, how) {
    const rule = model.rules[firing.ruleIndex];
    if (!rule || rule.name !== firing.rule) throw new Error(`no such rule: ${firing.rule}`);
    if (!isEnabled(model, state, firing)) throw new Error(`${firing.rule} on ${firing.instances.join(" + ")} is not enabled`);
    const instances = state.instances.map(x => ({ ...x, sites: { ...x.sites } }));   // seq is a string: copied by value
    const counters = { ...(state.counters || {}) };
    // rung 8: created agents — numbered on from the last of their kind, born with default states
    const born = [];
    for (const c of rule.creates) {
      const agent = model.agentsByName[c.agent];
      counters[c.agent] = (counters[c.agent] || Math.max(0, ...state.instances.filter(i => i.agent === c.agent).map(i => +i.id.split("#")[1]))) + 1;
      const sites = {};
      for (const st of agent.sites) sites[st.name] = st.name in c.sites ? c.sites[st.name] : st.default;
      const inst = { id: `${c.agent}#${counters[c.agent]}`, agent: c.agent, sites };
      if (agent.kind === "strand") inst.seq = "";
      instances.push(inst); born.push(inst.id);
    }
    const next = Object.fromEntries(instances.map(x => [x.id, x]));
    const ids = [...firing.instances, ...born];
    const kindOf = (id, s) => model.agentsByName[next[id].agent].sitesByName[s].kind;
    ids.forEach((id, i) => { for (const [s, v] of Object.entries(rule.rhs[i].sites)) next[id].sites[s] = withState(next[id].sites[s], v); });
    const setLink = (id, s, l) => { next[id].sites[s] = withLink(next[id].sites[s], l, kindOf(id, s)); };
    for (const b of rule.unbinds) { setLink(ids[b.a.idx], b.a.site, BARE); setLink(ids[b.b.idx], b.b.site, BARE); }
    for (const b of rule.binds) {
      setLink(ids[b.a.idx], b.a.site, endKey(ids[b.b.idx], b.b.site));
      setLink(ids[b.b.idx], b.b.site, endKey(ids[b.a.idx], b.a.site));
    }
    // rung 10b: cursors attach, advance, write, release
    const cursorEvents = [];
    for (const mv of rule.moves) {
      const me = next[ids[mv.idx]];
      if (mv.effect === "attach") { const sid = ids[mv.strandIdx]; me.sites[mv.site] = sid + "^1"; cursorEvents.push({ kind: "attach", id: me.id, site: mv.site, strand: sid, pos: 1 }); }
      else if (mv.effect === "advance") { const c = cursorOf(me.sites[mv.site]); me.sites[mv.site] = c.strand + "^" + (c.pos + 1); cursorEvents.push({ kind: "advance", id: me.id, site: mv.site, strand: c.strand, pos: c.pos + 1 }); }
      else if (mv.effect === "write") { const c = cursorOf(me.sites[mv.site]); const st = next[c.strand]; st.seq = st.seq + mv.letter; me.sites[mv.site] = c.strand + "^" + (st.seq.length + 1); cursorEvents.push({ kind: "write", id: me.id, site: mv.site, strand: c.strand, letter: mv.letter, pos: st.seq.length }); }
      else if (mv.effect === "release") { const c = cursorOf(me.sites[mv.site]); me.sites[mv.site] = BARE; cursorEvents.push({ kind: "release", id: me.id, site: mv.site, strand: c ? c.strand : null }); }
    }
    // rung 9: the destroyed agents go (their bonds were broken above, by construction of the rule)
    const gone = new Set(rule.destroys.map(d => ids[d.idx]));
    const kept = instances.filter(x => !gone.has(x.id));
    const at = ref => ({ id: ids[ref.idx], site: ref.site });
    const events = [
      ...rule.transfers.map(t => ({ kind: "transfer", group: t.group, from: at(t.from), to: at(t.to) })),
      ...rule.sets.map(c => ({ kind: "set", id: ids[c.idx], site: c.site, from: c.from, to: c.to })),
      ...rule.binds.map(b => ({ kind: "bind", a: at(b.a), b: at(b.b) })),
      ...rule.unbinds.map(b => ({ kind: "unbind", a: at(b.a), b: at(b.b) })),
      ...born.map(id => ({ kind: "create", id, agent: next[id].agent })),
      ...rule.destroys.map(d => ({ kind: "destroy", id: ids[d.idx], agent: d.agent })),
      ...cursorEvents,
    ];
    const step = state.step + 1;
    const entry = { step, rule: rule.name, instances: ids.slice(), events, how: how || "chosen" };
    return { state: { instances: kept, step, trace: [...state.trace, entry], counters }, events };
  }

  // how many of each group are in the mix — invariant across firings (the conservation law, checked)
  function groupCensus(model, state) {
    const census = {};
    for (const inst of state.instances) {
      const agent = model.agentsByName[inst.agent];
      for (const s of agent.sites) {
        if (s.kind === "link" || !s.group) continue;
        const v = stateOf(inst.sites[s.name]);
        if (v !== BARE) census[v] = (census[v] || 0) + 1;
      }
    }
    return census;
  }

  // every bond in the mix, once: [{a:{id,site}, b:{id,site}}]
  function bonds(model, state) {
    const out = [];
    for (const inst of state.instances) for (const [site, raw] of Object.entries(inst.sites)) {
      const v = linkOf(raw);
      if (v === BARE) continue;
      const [id, psite] = [v.slice(0, v.lastIndexOf(".")), v.slice(v.lastIndexOf(".") + 1)];
      if (endKey(inst.id, site) < v) out.push({ a: { id: inst.id, site }, b: { id, site: psite } });
    }
    return out;
  }

  /* ---------------- pools (rung 10a) ---------------- */

  // the key two molecules share when nothing tells them apart: same agent, same states, no bonds. null if bound.
  function poolKey(model, inst, held) {
    const agent = model.agentsByName[inst.agent];
    if (agent.kind === "strand") return held && held.has(inst.id) ? null : `${inst.agent}=${inst.seq}`;
    const parts = [];
    for (const st of agent.sites) {
      const v = inst.sites[st.name];
      if (st.kind === "cursor") { if (v !== BARE) return null; continue; }
      if (st.kind !== "state" && linkOf(v) !== BARE) return null;
      if (st.kind !== "link") parts.push(`${st.name}=${stateOf(v)}`);
    }
    return inst.agent + (parts.length ? "(" + parts.join(",") + ")" : "");
  }
  // the strands some cursor is on
  const heldStrands = state => new Set(state.instances.flatMap(i => Object.values(i.sites).map(cursorOf).filter(Boolean).map(c => c.strand)));

  // the pools in a state, in order of first appearance: [{key, agent, ids}]
  function pools(model, state) {
    const out = [], byKey = new Map(), held = heldStrands(state);
    for (const inst of state.instances) {
      const k = poolKey(model, inst, held);
      if (k === null) continue;
      if (!byKey.has(k)) { const p = { key: k, agent: inst.agent, ids: [] }; byKey.set(k, p); out.push(p); }
      byKey.get(k).ids.push(inst.id);
    }
    return out;
  }

  // the enabled firings with interchangeable molecules folded: each entry is one representative
  // firing plus `ways` (how many concrete firings it stands for) and `parts` for display —
  // {id} for a particular molecule, {pool, size} where any member of the pool would do.
  function enabledPooled(model, state) {
    const byId = Object.fromEntries(state.instances.map(x => [x.id, x]));
    const size = {}, held = heldStrands(state);
    for (const p of pools(model, state)) size[p.key] = p.ids.length;
    const groups = new Map();
    for (const f of enabled(model, state)) {
      const keys = f.instances.map(id => poolKey(model, byId[id], held));
      const sig = f.rule + "|" + keys.map((k, i) => k === null ? f.instances[i] : k).join("+");
      if (!groups.has(sig)) groups.set(sig, { ...f, ways: 0, parts: f.instances.map((id, i) => keys[i] === null || size[keys[i]] === 1 ? { id } : { pool: byId[id].agent, size: size[keys[i]] }) });
      groups.get(sig).ways++;
    }
    return [...groups.values()];
  }

  const describeFiring = f => `${f.rule} : ${f.instances.join(" + ")}`;
  const describePooled = f => `${f.rule} : ${f.parts.map(p => p.id ? p.id : `${p.pool} (any of ${p.size})`).join(" + ")}`;
  const describeEvent = e => e.kind === "transfer" ? `${e.group}: ${e.from.id}.${e.from.site} → ${e.to.id}.${e.to.site}`
    : e.kind === "bind" ? `bond: ${e.a.id}.${e.a.site} — ${e.b.id}.${e.b.site}`
    : e.kind === "unbind" ? `break: ${e.a.id}.${e.a.site} — ${e.b.id}.${e.b.site}`
    : e.kind === "create" ? `new: ${e.id}`
    : e.kind === "destroy" ? `gone: ${e.id}`
    : e.kind === "attach" ? `${e.id}.${e.site} on ${e.strand} at ${e.pos}`
    : e.kind === "advance" ? `${e.id}.${e.site} → ${e.pos}`
    : e.kind === "write" ? `${e.letter} → ${e.strand} (now ${e.pos})`
    : e.kind === "release" ? `${e.id}.${e.site} lets go of ${e.strand}`
    : `${e.id}.${e.site}: ${e.from} → ${e.to}`;

  // rung 10s: the five answers for each switch, read against a state — how many molecules are held,
  // and whether the fault can fire NOW (the one computed fact that separates the healthy file from
  // the disease file: same rulebook, one letter in the mix).
  function switchReport(model, state) {
    const en = state ? enabled(model, state) : [];
    return (model.switches || []).map(sw => {
      const H = sw.holds;
      const mine = state ? state.instances.filter(i => i.agent === H.agent) : [];
      const held = mine.filter(i => i.sites[H.site] === H.state).length;
      const roleOf = {};
      for (const r of ["on", "off", "does"]) if (sw[r]) roleOf[sw[r].rule] = r;
      if (sw.fault) roleOf[sw.fault.rule] = "fault";
      return {
        name: sw.name, holds: H, on: sw.on, off: sw.off, does: sw.does, fault: sw.fault, holes: sw.holes, roleOf,
        held, open: mine.length - held,
        faultEnabled: !!(sw.fault && en.some(f => f.rule === sw.fault.rule)),
        onEnabled: !!(sw.on && en.some(f => f.rule === sw.on.rule)),
      };
    });
  }

  return { version: "0.12", BARE, BOUND, POLYMER, isLink, isCursor, cursorOf, stateOf, linkOf, heldStrands, parseModel, initialState, enabled, enabledPooled, fire, groupCensus, bonds, factors, switchReport, poolKey, pools, describeFiring, describePooled, describeEvent, splitTop };
});
