/* =====================================================================
 * SCHALTWERK core tests — run with:  node --test
 * Pure language core + pure layout only (no DOM). The regression net as the
 * language grows: rung 1 is ONE EVENT — a kinase moving a phosphate from
 * ATP to a substrate, as a token game with no rates. Rung 2 is BONDS — a
 * site that holds a link, rules that bind, matching that reaches through
 * bonds. Rung 3 is the BRAKE and the GATE — a plain state the kinase must
 * have open, EPO as what opens it, V617F as a one-molecule rule — and it
 * forced one word, `bound`. Rung 4 goes DOWNSTREAM to STAT5 and forces bond
 * breaking. Rung 5 is the OFF SWITCH — a phosphatase — and forces the DUAL
 * site (a group that can be gripped) with its law: no group, no grip. Rung 6
 * takes the agents FROM SEQUENCE (a Strangschrift export, pasted) and lets an
 * agent be declared in parts. Rung 7 names FACTORS (complexes), counts them,
 * and exports their presence to Strangschrift. Rung 8 is CREATION — the gene
 * product comes back. Rung 9 is DESTRUCTION — nothing leaves the census.
 * Rung 10a POOLS interchangeable molecules. Rung 10b adds STRANDS and the CURSOR
 * — transcription as events, checked against Strangschrift. Extend this whenever
 * the core changes.
 * ===================================================================== */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const S = require("./schaltwerk.js");
const R = require("./schaltwerk-render.js");
const SX = require("./schaltwerk-strang.js");

const DIR = path.join(__dirname, "examples");
const KINASE = fs.readFileSync(path.join(DIR, "kinase.schalt"), "utf8");
const EPOR = fs.readFileSync(path.join(DIR, "epo-receptor.schalt"), "utf8");
const BRAKE = fs.readFileSync(path.join(DIR, "jak2-brake.schalt"), "utf8");
const V617F = fs.readFileSync(path.join(DIR, "jak2-v617f.schalt"), "utf8");
const STAT5 = fs.readFileSync(path.join(DIR, "jak2-stat5.schalt"), "utf8");
const OFF = fs.readFileSync(path.join(DIR, "jak2-off.schalt"), "utf8");
const SEQ = fs.readFileSync(path.join(DIR, "jak2-sequence.schalt"), "utf8");
const PFCP = fs.readFileSync(path.join(DIR, "pfcp.schalt"), "utf8");
const LOOP = fs.readFileSync(path.join(DIR, "jak2-loop.schalt"), "utf8");
const TURN = fs.readFileSync(path.join(DIR, "jak2-turnover.schalt"), "utf8");
const TX = fs.readFileSync(path.join(DIR, "transcription.schalt"), "utf8");
const METHYL = fs.readFileSync(path.join(DIR, "methylation.schalt"), "utf8");
const ok = src => {
  const m = S.parseModel(src);
  assert.deepEqual(m.errors, [], "expected no parse errors:\n" + JSON.stringify(m.errors, null, 2));
  return m;
};
const bad = (src, re) => {
  const m = S.parseModel(src);
  assert.ok(m.errors.length, "expected an error");
  assert.match(m.errors.map(e => e.message).join("\n"), re);
  return m;
};
const HEAD = `agent kinase
agent substrate : Y{-, P}
agent ATP : alpha{P}, beta{P}, gamma{P, -}
`;

/* ---------------- agents & sites ---------------- */

test("an agent may have no sites, or sites with states; the first state is the default", () => {
  const m = ok(HEAD);
  assert.deepEqual(m.agents.map(a => a.name), ["kinase", "substrate", "ATP"]);
  assert.equal(m.agents[0].sites.length, 0);
  const Y = m.agentsByName.substrate.sitesByName.Y;
  assert.deepEqual(Y.states, ["-", "P"]);
  assert.equal(Y.default, "-");
});

test("a site that can be bare (-) is a GROUP site; one that cannot is a plain state site", () => {
  const m = ok(HEAD);
  const atp = m.agentsByName.ATP;
  assert.equal(atp.sitesByName.gamma.group, true);
  assert.equal(atp.sitesByName.alpha.group, false);   // alpha{P} is fixed — never leaves
});

test("agent errors carry a line number and never sink the good lines", () => {
  const m = S.parseModel("agent a\nagent a\nagent b : Y{}\nagent c : Y{P} Y{P}\nagent d : Y{P, P}\nagent e");
  assert.deepEqual(m.errors.map(e => e.line), [2, 3, 4, 5]);
  assert.deepEqual(m.agents.map(a => a.name), ["a", "e"]);
});

/* ---------------- rules: DECLARED, then checked ---------------- */

test("a rule parses into left/right patterns; unmentioned sites are unconstrained", () => {
  const m = ok(HEAD + "rule p : kinase + ATP(gamma=P) + substrate(Y=-) -> kinase + ATP(gamma=-) + substrate(Y=P)");
  const r = m.rules[0];
  assert.equal(r.name, "p");
  assert.deepEqual(r.lhs.map(p => p.agent), ["kinase", "ATP", "substrate"]);
  assert.deepEqual(r.lhs[1].sites, { gamma: "P" });          // alpha/beta not mentioned → not constrained
  assert.deepEqual(r.rhs[2].sites, { Y: "P" });
});

test("COMPUTED: the transfer — P leaves ATP.gamma and arrives on substrate.Y", () => {
  const m = ok(KINASE);
  const r = m.rules[0];
  assert.deepEqual(r.transfers, [{ group: "P", from: { idx: 1, agent: "ATP", site: "gamma" }, to: { idx: 2, agent: "substrate", site: "Y" } }]);
  assert.deepEqual(r.sets, []);
});

test("COMPUTED: context — the agent a rule needs but leaves unchanged (rung 1: the kinase, which here is the catalyst)", () => {
  const m = ok(KINASE);
  assert.deepEqual(m.rules[0].context, [{ idx: 0, agent: "kinase" }]);
});

test("COMPUTED: groups are conserved — a phosphate from nothing is an error", () => {
  bad(HEAD + "rule p : kinase + substrate(Y=-) -> kinase + substrate(Y=P)", /creates a P from nothing/);
  bad(HEAD + "rule p : ATP(gamma=P) -> ATP(gamma=-)", /loses a P/);
});

test("the left side's agents reappear on the right in the same order; one that goes is written -Name in its place", () => {
  bad(HEAD + "rule p : ATP(gamma=P) + substrate(Y=-) -> substrate(Y=P) + ATP(gamma=-)", /reappear on the right in the same order/);
  bad(HEAD + "rule p : ATP(gamma=P) + substrate(Y=-) -> ATP(gamma=-)", /an agent that goes is written `-substrate` in its place/);
});

test("a site set on the right must be constrained on the left (say what you consume)", () => {
  bad(HEAD + "rule p : kinase + ATP(gamma=P) + substrate -> kinase + ATP(gamma=-) + substrate(Y=P)", /unconstrained on the left/);
});

test("rule errors: unknown agent, unknown site, illegal state, nothing changes, duplicate name", () => {
  bad(HEAD + "rule p : kinase + GTP(gamma=P) -> kinase + GTP(gamma=-)", /unknown agent `GTP`/);
  bad(HEAD + "rule p : ATP(delta=P) -> ATP(delta=-)", /has no site `delta`/);
  bad(HEAD + "rule p : substrate(Y=Q) -> substrate(Y=-)", /cannot be `Q`/);
  bad(HEAD + "rule p : substrate(Y=P) -> substrate(Y=P)", /changes nothing/);
  bad(HEAD + "rule p : substrate(Y=P) + ATP(gamma=-) -> substrate(Y=-) + ATP(gamma=P)\nrule p : substrate(Y=P) + ATP(gamma=-) -> substrate(Y=-) + ATP(gamma=P)", /already declared/);
});

/* ---------------- the mix & the token game (COMPUTED) ---------------- */

test("the mix expands into numbered instances with default states", () => {
  const m = ok(KINASE);
  const st = S.initialState(m);
  assert.deepEqual(st.instances.map(i => i.id), ["kinase#1", "ATP#1", "ATP#2", "ATP#3", "substrate#1", "substrate#2"]);
  assert.deepEqual(st.instances[1].sites, { alpha: "P", beta: "P", gamma: "P" });
  assert.deepEqual(st.instances[4].sites, { Y: "-" });
});

test("a mix entry may set initial states; a second mix is an error", () => {
  const m = ok(HEAD + "mix : substrate(Y=P) * 2, substrate");
  const st = S.initialState(m);
  assert.deepEqual(st.instances.map(i => i.sites.Y), ["P", "P", "-"]);
  bad(HEAD + "mix : kinase\nmix : kinase", /only one `mix`/);
  bad(HEAD + "mix : kinase * 0", /positive integer/);
});

test("enabled firings = every injective matching: 1 kinase × 3 ATP × 2 substrates = 6", () => {
  const m = ok(KINASE);
  const en = S.enabled(m, S.initialState(m));
  assert.equal(en.length, 6);
  assert.equal(S.describeFiring(en[0]), "phosphorylate : kinase#1 + ATP#1 + substrate#1");
});

test("firing is pure: a new state, the old untouched; the events name the concrete transfer", () => {
  const m = ok(KINASE);
  const st = S.initialState(m);
  const { state: s1, events } = S.fire(m, st, S.enabled(m, st)[0]);
  assert.equal(st.instances[1].sites.gamma, "P");            // old state untouched
  assert.equal(s1.instances[1].sites.gamma, "-");            // ATP#1 is now ADP
  assert.equal(s1.instances[4].sites.Y, "P");                // substrate#1 phosphorylated
  assert.deepEqual(events.map(S.describeEvent), ["P: ATP#1.gamma → substrate#1.Y"]);
  assert.equal(s1.step, 1);
  assert.equal(s1.trace.length, 1);
});

test("the game runs out: 6 → 2 → 0 enabled, and the phosphate count never changes", () => {
  const m = ok(KINASE);
  let st = S.initialState(m);
  assert.deepEqual(S.groupCensus(m, st), { P: 3 });
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.equal(S.enabled(m, st).length, 2);
  assert.deepEqual(S.groupCensus(m, st), { P: 3 });
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.equal(S.enabled(m, st).length, 0);
  assert.deepEqual(S.groupCensus(m, st), { P: 3 });
  assert.equal(st.instances.filter(i => i.agent === "ATP" && i.sites.gamma === "P").length, 1);
});

test("firing something that is not enabled throws (the core will not fake a step)", () => {
  const m = ok(KINASE);
  const st = S.initialState(m);
  const f = S.enabled(m, st)[0];
  const s1 = S.fire(m, st, f).state;
  assert.throws(() => S.fire(m, s1, f), /not enabled/);
});

/* ---------------- pure layout ---------------- */

test("layoutMix: one column per agent type, interchangeable molecules pooled into one card, every position distinct", () => {
  const m = ok(KINASE);
  const L = R.layoutMix(m, S.initialState(m).instances, 800, 480);
  assert.equal(L.cards.length, 3);                                   // kinase, a pool of 3 ATP, a pool of 2 substrates
  assert.deepEqual(L.cards.map(c => c.count), [1, 2, 3]);
  assert.equal(L.cards.reduce((a, c) => a + c.members.length, 0), 6);
  const xs = new Set(L.cards.map(c => c.x));
  assert.equal(xs.size, 3);
  const pts = L.cards.flatMap(c => [[c.x, c.y], ...c.sites.map(s => [s.x, s.y])]).map(p => p.join(","));
  assert.equal(new Set(pts).size, pts.length);
  const atp = L.cards.find(c => c.id === "ATP#1");
  assert.deepEqual(atp.members, ["ATP#1", "ATP#2", "ATP#3"]);
  assert.deepEqual(atp.sites.map(s => s.name), ["alpha", "beta", "gamma"]);
  assert.equal(atp.sites[2].state, "P");
});

/* ---------------- rung 2: bonds ---------------- */

const HEAD2 = `agent JAK2 : rec[EpoR.jak], Y1007{-, P}
agent EpoR : jak[JAK2.rec], dim[EpoR.dim]
agent ATP  : alpha{P}, beta{P}, gamma{P, -}
`;
const assemble = m => {           // dock both kinases, pair the receptors
  let st = S.initialState(m);
  const by = n => S.enabled(m, st).filter(f => f.rule === n);
  st = S.fire(m, st, by("dock")[0]).state;
  st = S.fire(m, st, by("dock")[0]).state;
  st = S.fire(m, st, by("pair")[0]).state;
  return st;
};

test("a link site is declared with [Partner.site]; it is bare by default and is not a group site", () => {
  const m = ok(HEAD2);
  const rec = m.agentsByName.JAK2.sitesByName.rec;
  assert.equal(rec.kind, "link");
  assert.deepEqual(rec.partners, [{ agent: "EpoR", site: "jak" }]);
  assert.equal(rec.default, "-");
  assert.equal(m.agentsByName.EpoR.sitesByName.dim.partners[0].agent, "EpoR");   // a site may bind its own kind
});

test("a bond is declared from both ends: the partner must exist, be a link site, and name us back", () => {
  bad("agent A : x[B.y]", /there is no agent `B`/);
  bad("agent A : x[B.y]\nagent B : y{-, P}", /not a link site/);
  bad("agent A : x[B.y]\nagent B : y[A.z]\n", /does not list `A.x`/);
  bad("agent A : x[B.y]\nagent B : y[A.x]\nagent C : z[]", /names no partner/);
});

test("in a rule, the same label on two link sites is one bond; a link site takes `-` or a label, never a state", () => {
  const m = ok(HEAD2 + "rule dock : JAK2(rec=-) + EpoR(jak=-) -> JAK2(rec=1) + EpoR(jak=1)");
  assert.deepEqual(m.rules[0].binds, [{ a: { idx: 0, agent: "JAK2", site: "rec" }, b: { idx: 1, agent: "EpoR", site: "jak" } }]);
  assert.deepEqual(m.rules[0].context, []);
  bad(HEAD2 + "rule r : JAK2(rec=P) -> JAK2(rec=-)", /is a link site/);
  bad(HEAD2 + "rule r : JAK2(rec=-) + EpoR(jak=-) -> JAK2(rec=1) + EpoR(jak=-)", /appears once/);
  bad(HEAD2 + "rule r : JAK2(rec=-) + EpoR(jak=-, dim=-) -> JAK2(rec=1) + EpoR(jak=1, dim=1)", /appears 3 times/);
  bad(HEAD2 + "rule r : JAK2(rec=-) + JAK2(rec=-) -> JAK2(rec=1) + JAK2(rec=1)", /not declared to bind/);
});

test("binding needs both ends shown bare on the left; moving a bond in one step is an error (break it, then bind)", () => {
  bad(HEAD2 + "rule r : JAK2 + EpoR(jak=-) -> JAK2(rec=1) + EpoR(jak=1)", /unconstrained on the left/);
  bad(HEAD2 + "rule r : JAK2(rec=-) + EpoR -> JAK2(rec=1) + EpoR(jak=1)", /unconstrained on the left/);
  bad(HEAD2 + "rule r : JAK2(rec=1) + EpoR(jak=1) + EpoR(jak=-) -> JAK2(rec=2) + EpoR(jak=-) + EpoR(jak=2)", /new partner/);
  bad(HEAD2 + "mix : JAK2(rec=1)", /starts unbound/);
});

test("a rule may be split at the arrow: a line starting with -> continues the line above (errors keep the rule's first line)", () => {
  const m = ok(HEAD2 + "rule dock : JAK2(rec=-) + EpoR(jak=-)\n  -> JAK2(rec=1) + EpoR(jak=1)");
  assert.equal(m.rules[0].name, "dock");
  const e = S.parseModel(HEAD2 + "rule r : JAK2(rec=-) + EpoR(jak=-)\n  -> JAK2(rec=1) + EpoR(jak=-)");
  assert.equal(e.errors[0].line, 4);
});

test("COMPUTED: context in transphos is the two receptors and the kinase doing the work — the geometry the event needs", () => {
  const m = ok(EPOR);
  const r = m.rules.find(x => x.name === "transphos");
  assert.deepEqual(r.context.map(c => c.idx), [1, 2, 3]);
  assert.deepEqual(r.transfers.map(t => `${t.from.agent}.${t.from.site}>${t.to.agent}.${t.to.site}`), ["ATP.gamma>JAK2.Y1007"]);
  assert.deepEqual(r.binds, []);
});

test("adjacency is the gate: at the start nothing can trans-phosphorylate, though both kinases and ATP are present", () => {
  const m = ok(EPOR);
  const en = S.enabled(m, S.initialState(m));
  assert.deepEqual(en.map(f => f.rule), ["dock", "dock", "dock", "dock", "pair"]);
});

test("a symmetric matching is one event: pair EpoR#1+EpoR#2 is listed once, not twice", () => {
  const m = ok(EPOR);
  const pairs = S.enabled(m, S.initialState(m)).filter(f => f.rule === "pair");
  assert.equal(pairs.length, 1);
  assert.deepEqual(pairs[0].instances, ["EpoR#1", "EpoR#2"]);
});

test("binding sets both ends; the bond list reads the mix once per bond", () => {
  const m = ok(EPOR);
  const st = S.initialState(m);
  const { state: s1, events } = S.fire(m, st, S.enabled(m, st)[0]);
  assert.equal(s1.instances.find(i => i.id === "JAK2#1").sites.rec, "EpoR#1.jak");
  assert.equal(s1.instances.find(i => i.id === "EpoR#1").sites.jak, "JAK2#1.rec");
  assert.deepEqual(events.map(S.describeEvent), ["bond: JAK2#1.rec — EpoR#1.jak"]);
  assert.equal(st.instances.find(i => i.id === "JAK2#1").sites.rec, "-");       // old state untouched
  assert.equal(S.bonds(m, assemble(m)).length, 3);
});

test("the match reaches through bonds: assembled, transphos is enabled 4 ways (2 substrates × 2 ATP), each kinase only on its neighbour", () => {
  const m = ok(EPOR);
  let st = assemble(m);
  const en = S.enabled(m, st);
  assert.deepEqual(en.map(f => f.rule), ["transphos", "transphos", "transphos", "transphos"]);
  // the substrate JAK2 (idx 0) and the kinase JAK2 (idx 3) are always the two different kinases
  for (const f of en) assert.notEqual(f.instances[0], f.instances[3]);
  const r = S.fire(m, st, en[0]);
  assert.deepEqual(r.events.map(S.describeEvent), ["P: ATP#1.gamma → JAK2#1.Y1007"]);
  st = r.state;
  assert.equal(S.enabled(m, st).length, 1);        // the other kinase, the other ATP
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.equal(S.enabled(m, st).length, 0);
  assert.deepEqual(S.groupCensus(m, st), { P: 2 });
  assert.ok(st.instances.filter(i => i.agent === "JAK2").every(i => i.sites.Y1007 === "P"));
});

test("a bond that is not there blocks the match: dock one kinase only, pair, and transphos needs the second", () => {
  const m = ok(EPOR);
  let st = S.initialState(m);
  const by = n => S.enabled(m, st).filter(f => f.rule === n);
  st = S.fire(m, st, by("dock")[0]).state;
  st = S.fire(m, st, by("pair")[0]).state;
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["dock"]);
});

test("layoutMix: link sites carry their kind, and a bond becomes an arc between its two site positions", () => {
  const m = ok(EPOR);
  const st = assemble(m);
  const L = R.layoutMix(m, st.instances, 900, 500);
  const jak = L.cards.find(c => c.id === "JAK2#1");
  assert.equal(jak.sites[0].kind, "link");
  assert.equal(jak.sites[1].kind, "state");
  assert.equal(L.bonds.length, 3);
  for (const b of L.bonds) assert.match(b.d, /^M .* Q .* \d/);
  assert.equal(R.layoutMix(m, S.initialState(m).instances, 900, 500).bonds.length, 0);
});

/* ---------------- rung 3: the brake, the gate, the mutation ---------------- */

const HEAD3 = `agent JAK2 : rec[EpoR.jak], Y1007{-, P}, jh2{braked, open}, res617{V, F}
agent EpoR : jak[JAK2.rec], dim[EpoR.dim], epo[EPO.a, EPO.b]
agent EPO  : a[EpoR.epo], b[EpoR.epo]
agent ATP  : alpha{P}, beta{P}, gamma{P, -}
`;
const fireAll = (m, st, name) => { let x = st; for (;;) { const f = S.enabled(m, x).filter(y => y.rule === name)[0]; if (!f) return x; x = S.fire(m, x, f).state; } };
const assemble3 = (m) => { let st = S.initialState(m); st = fireAll(m, st, "dock"); return fireAll(m, st, "pair"); };

test("`bound` on a link site matches bound-to-anything, partner unnamed; it cannot be set, changed or used in the mix", () => {
  const m = ok(HEAD3 + "rule release : JAK2(rec=1, jh2=braked) + EpoR(jak=1, epo=bound) -> JAK2(rec=1, jh2=open) + EpoR(jak=1, epo=bound)");
  assert.equal(m.rules[0].lhs[1].bonds.epo, "bound");
  assert.deepEqual(m.rules[0].sets.map(c => `${c.site}:${c.from}>${c.to}`), ["jh2:braked>open"]);
  assert.deepEqual(m.rules[0].binds, []);
  assert.deepEqual(m.rules[0].context.map(c => c.agent), ["EpoR"]);
  bad(HEAD3 + "rule r : JAK2(rec=-) -> JAK2(rec=bound)", /cannot be set to `bound`/);
  bad(HEAD3 + "rule r : JAK2(rec=bound) -> JAK2(rec=-)", /only knows as `bound`/);
  bad(HEAD3 + "rule r : JAK2(jh2=bound) -> JAK2(jh2=open)", /cannot be `bound`/);
  bad(HEAD3 + "mix : JAK2(rec=bound)", /starts unbound/);
});

test("the brake holds: assembled without EPO, nothing can release and nothing can trans-phosphorylate", () => {
  const m = ok(BRAKE.replace("EPO * 1, ", ""));      // the healthy rulebook, hormone removed
  const st = assemble3(m);
  assert.deepEqual(S.enabled(m, st), []);
});

test("the healthy path is a chain of gates: dock, pair, bridge, release ×2, then transphos ×4", () => {
  const m = ok(BRAKE);
  let st = S.initialState(m);
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["dock", "dock", "dock", "dock", "pair"]);
  st = assemble3(m);
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["bridge", "bridge"]);     // EPO's two faces, two ways round
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.deepEqual(S.enabled(m, st).map(S.describeFiring), ["release : JAK2#1 + EpoR#1", "release : JAK2#2 + EpoR#2"]);
  const one = S.fire(m, st, S.enabled(m, st)[0]);
  assert.deepEqual(one.events.map(S.describeEvent), ["JAK2#1.jh2: braked → open"]);
  assert.equal(S.enabled(m, one.state).filter(f => f.rule === "transphos").length, 2);   // only the open kinase can act
  st = fireAll(m, st, "release");
  assert.equal(S.enabled(m, st).filter(f => f.rule === "transphos").length, 4);
  st = fireAll(m, st, "transphos");
  assert.deepEqual(S.enabled(m, st), []);
  assert.deepEqual(S.groupCensus(m, st), { P: 2 });
  assert.deepEqual(st.trace.map(t => t.rule), ["dock", "dock", "pair", "bridge", "release", "release", "transphos", "transphos"]);
});

test("V617F is a rule whose left side is one molecule: enabled at step 0, needing nothing; never enabled for a V kinase", () => {
  const h = ok(BRAKE), d = ok(V617F);
  assert.ok(!S.enabled(h, S.initialState(h)).some(f => f.rule === "V617F"));
  const en = S.enabled(d, S.initialState(d)).filter(f => f.rule === "V617F");
  assert.deepEqual(en.map(f => f.instances), [["JAK2#1"], ["JAK2#2"]]);
  assert.deepEqual(d.rules.find(r => r.name === "V617F").context, []);
});

test("the disease path needs no hormone: with EPO absent from the mix, the mutant assembles, self-releases and fires", () => {
  const m = ok(V617F);
  assert.ok(!S.initialState(m).instances.some(i => i.agent === "EPO"));
  let st = assemble3(m);
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["V617F", "V617F"]);
  st = fireAll(m, st, "V617F");
  assert.equal(S.enabled(m, st).filter(f => f.rule === "transphos").length, 4);
  st = fireAll(m, st, "transphos");
  assert.ok(st.instances.filter(i => i.agent === "JAK2").every(i => i.sites.Y1007 === "P"));
  assert.ok(!st.trace.some(t => t.rule === "bridge" || t.rule === "release"));
});

test("the heterozygote: F self-releases and phosphorylates V; V, still braked, cannot return the favour without EPO", () => {
  const m = ok(V617F.replace("JAK2(res617=F) * 2", "JAK2(res617=V), JAK2(res617=F)"));
  let st = assemble3(m);
  st = fireAll(m, st, "V617F");
  const en = S.enabled(m, st).filter(f => f.rule === "transphos");
  assert.equal(en.length, 2);
  for (const f of en) { assert.equal(f.instances[0], "JAK2#1"); assert.equal(f.instances[3], "JAK2#2"); }   // substrate V, kinase F
  st = fireAll(m, st, "transphos");
  assert.deepEqual(st.instances.filter(i => i.agent === "JAK2").map(i => i.sites.Y1007), ["P", "-"]);
});

test("the two rung-3 files differ in the mix line only — the disease is one letter and a missing hormone", () => {
  const code = src => src.split("\n").map(l => l.replace(/#.*$/, "").trim()).filter(l => l.length);
  const a = code(BRAKE), b = code(V617F);
  assert.equal(a.length, b.length);
  const diff = a.map((l, i) => [l, b[i]]).filter(([x, y]) => x !== y);
  assert.deepEqual(diff, [["mix : JAK2(res617=V) * 2, EpoR * 2, EPO * 1, ATP * 2", "mix : JAK2(res617=F) * 2, EpoR * 2, ATP * 2"]]);
});

/* ---------------- rung 4: downstream, and bond breaking ---------------- */

const PATH = ["dock", "dock", "pair", "bridge", "release", "release", "transphos", "transphos",
              "tail", "recruit", "activate", "leave", "recruit", "activate", "leave", "dimerise"];
const walk = (m, names) => { let st = S.initialState(m); for (const n of names) { const f = S.enabled(m, st).filter(x => x.rule === n)[0]; assert.ok(f, `${n} should be enabled`); st = S.fire(m, st, f).state; } return st; };

test("a rule may break a bond: a label on the left, both ends bare on the right; the other end must be let go too", () => {
  const m = ok(HEAD2 + "rule undock : JAK2(rec=1) + EpoR(jak=1) -> JAK2(rec=-) + EpoR(jak=-)");
  assert.deepEqual(m.rules[0].unbinds, [{ a: { idx: 0, agent: "JAK2", site: "rec" }, b: { idx: 1, agent: "EpoR", site: "jak" } }]);
  assert.deepEqual(m.rules[0].binds, []);
  assert.deepEqual(m.rules[0].context, []);
  bad(HEAD2 + "rule r : JAK2(rec=1) + EpoR(jak=1) -> JAK2(rec=-) + EpoR(jak=1)", /appears once/);                       // a dangling label is caught first
  bad(HEAD2 + "rule r : JAK2(rec=1) + EpoR(jak=1) + JAK2(rec=-) -> JAK2(rec=-) + EpoR(jak=2) + JAK2(rec=2)", /its other end, is not shown bare/);   // a hand-off in one step
});

test("breaking fires: both ends go bare, the event says break, and the broken firing is no longer enabled", () => {
  const m = ok(HEAD2 + "rule dock : JAK2(rec=-) + EpoR(jak=-) -> JAK2(rec=1) + EpoR(jak=1)\nrule undock : JAK2(rec=1) + EpoR(jak=1) -> JAK2(rec=-) + EpoR(jak=-)\nmix : JAK2, EpoR");
  let st = S.initialState(m);
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  const en = S.enabled(m, st);
  assert.deepEqual(en.map(f => f.rule), ["undock"]);
  const r = S.fire(m, st, en[0]);
  assert.deepEqual(r.events.map(S.describeEvent), ["break: JAK2#1.rec — EpoR#1.jak"]);
  assert.equal(r.state.instances[0].sites.rec, "-");
  assert.equal(r.state.instances[1].sites.jak, "-");
  assert.deepEqual(S.enabled(m, r.state).map(f => f.rule), ["dock"]);
  assert.throws(() => S.fire(m, r.state, en[0]), /not enabled/);
});

test("the rulebook only grows: every rung-3 rule appears verbatim in the rung-4 file", () => {
  const rules = src => src.split("\n").map(l => l.replace(/#.*$/, "").trim()).filter(l => l.startsWith("rule ") || l.startsWith("->"));
  const r3 = rules(BRAKE), r4 = rules(STAT5);
  for (const l of r3) assert.ok(r4.includes(l), "missing in rung 4: " + l);
});

test("the healthy pathway runs end to end in sixteen events, costs exactly five ATP, and ends with nothing enabled", () => {
  const m = ok(STAT5);
  const st = walk(m, PATH);
  assert.deepEqual(S.enabled(m, st), []);
  assert.deepEqual(S.groupCensus(m, st), { P: 5 });
  assert.ok(st.instances.filter(i => i.agent === "ATP").every(i => i.sites.gamma === "-"));
  const stats = st.instances.filter(i => i.agent === "STAT5");
  assert.ok(stats.every(i => i.sites.Y694 === "P" && i.sites.sh2 === "-"));
  assert.equal(stats[0].sites.dim, "STAT5#2.dim");
  assert.equal(st.trace.filter(t => t.events.some(e => e.kind === "unbind")).length, 2);
});

test("the phosphate is the address: with Y343 bare, STAT5 cannot dock; phosphorylated STAT5 cannot re-dock; unphosphorylated cannot leave or pair", () => {
  const m = ok(STAT5);
  let st = walk(m, PATH.slice(0, 8));                               // kinases active, tail still bare
  assert.ok(!S.enabled(m, st).some(f => f.rule === "recruit"));
  st = walk(m, PATH.slice(0, 10));                                  // tail written, STAT5#1 docked
  assert.ok(!S.enabled(m, st).some(f => f.rule === "leave" || f.rule === "dimerise"));
  assert.equal(S.enabled(m, st).filter(f => f.rule === "recruit").length, 0);   // the tail slot is taken
  st = walk(m, PATH.slice(0, 12));                                  // STAT5#1 phosphorylated and gone
  assert.deepEqual(S.enabled(m, st).filter(f => f.rule === "recruit").map(f => f.instances[0]), ["STAT5#2"]);
});

test("the disease runs the same downstream: F kinases, no EPO, and the STAT5 pair still forms", () => {
  const m = ok(STAT5.replace("JAK2(res617=V) * 2, EpoR * 2, STAT5 * 2, EPO * 1, ATP * 5", "JAK2(res617=F) * 2, EpoR * 2, STAT5 * 2, ATP * 5"));
  const st = walk(m, ["dock", "dock", "pair", "V617F", "V617F", "transphos", "transphos", "tail", "recruit", "activate", "leave", "recruit", "activate", "leave", "dimerise"]);
  assert.equal(st.instances.find(i => i.id === "STAT5#1").sites.dim, "STAT5#2.dim");
});

test("layoutMix fits a crowded mix: every molecule on exactly one card, every card inside the frame, none overlapping", () => {
  const m = ok(STAT5);
  const L = R.layoutMix(m, S.initialState(m).instances, 800, 360);
  assert.equal(L.cards.reduce((a, c) => a + c.members.length, 0), 12);
  assert.equal(L.cards.length, 5);                                   // JAK2 ×2, EpoR ×2, STAT5 ×2, EPO, ATP ×5 — pooled
  for (const c of L.cards) {
    assert.ok(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= 800, `${c.id} x out of frame`);
    assert.ok(c.y - c.h / 2 >= 0 && c.y + c.h / 2 <= 360, `${c.id} y out of frame`);
  }
  for (let i = 0; i < L.cards.length; i++) for (let j = i + 1; j < L.cards.length; j++) {
    const a = L.cards[i], b = L.cards[j];
    const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
    assert.ok(!overlap, `${a.id} overlaps ${b.id}`);
  }
});

/* ---------------- rung 5: the off switch, and the dual site ---------------- */

const OFFPATH = [...PATH, "tail429", "recruit_shp", "off", "off_across", "clear343"];
const HEAD5 = `agent EpoR  : Y343{-, P}[STAT5.sh2]
agent STAT5 : sh2[EpoR.Y343]
agent water : p{-, P}
`;

test("a dual site is declared with both {states} and [partners]; it must be able to be bare; a state may not be a number", () => {
  const m = ok(HEAD5);
  const y = m.agentsByName.EpoR.sitesByName.Y343;
  assert.equal(y.kind, "dual"); assert.equal(y.group, true); assert.equal(y.default, "-");
  assert.deepEqual(y.partners, [{ agent: "STAT5", site: "sh2" }]);
  bad("agent A : x{P}[B.y]\nagent B : y[A.x]", /must list `-`/);
  bad("agent A : x{-, 1}", /not a number/);
});

test("a dual value reads <state>:<grip>: P alone is state only, P:- free, P:1 gripped as 1, :1 grip only", () => {
  const m = ok(HEAD5 + "rule r : STAT5(sh2=-) + EpoR(Y343=P:-) -> STAT5(sh2=1) + EpoR(Y343=P:1)\nrule l : STAT5(sh2=1) + EpoR(Y343=:1) -> STAT5(sh2=-) + EpoR(Y343=:-)");
  assert.deepEqual(m.rules[0].lhs[1], { agent: "EpoR", sites: { Y343: "P" }, bonds: { Y343: "-" }, cursors: {} });
  assert.deepEqual(m.rules[0].binds.map(b => b.b.site), ["Y343"]);
  assert.deepEqual(m.rules[1].lhs[1], { agent: "EpoR", sites: {}, bonds: { Y343: "1" }, cursors: {} });
  assert.deepEqual(m.rules[1].unbinds.length, 1);
  bad(HEAD5 + "rule r : EpoR(Y343=Q) -> EpoR(Y343=P)", /cannot be `Q`/);
  bad(HEAD5 + "rule r : EpoR(Y343=P:x) -> EpoR(Y343=P:-)", /grip on `EpoR.Y343`/);
});

test("the law — no group, no grip: strip a gripped site and keep the grip, or grip a bare site, and the validator refuses", () => {
  bad(HEAD5 + "rule x : STAT5(sh2=1) + EpoR(Y343=P:1) + water(p=-) -> STAT5(sh2=1) + EpoR(Y343=-:1) + water(p=P)", /no group, no grip: break the bond/);
  bad(HEAD5 + "rule x : STAT5(sh2=-) + EpoR(Y343=-:-) -> STAT5(sh2=1) + EpoR(Y343=-:1)", /while it is bare — no group, no grip/);
  bad(HEAD5 + "rule x : STAT5(sh2=-) + EpoR(Y343=:-) -> STAT5(sh2=1) + EpoR(Y343=:1)", /without saying what is there/);
  bad(HEAD5 + "rule x : EpoR(Y343=P) + water(p=-) -> EpoR(Y343=-) + water(p=P)", /without saying whether it is gripped/);
  // and the honest forms pass: strip a free one; strip a gripped one and break the grip in the same rule
  ok(HEAD5 + "rule x : EpoR(Y343=P:-) + water(p=-) -> EpoR(Y343=-) + water(p=P)");
  ok(HEAD5 + "rule x : STAT5(sh2=1) + EpoR(Y343=P:1) + water(p=-) -> STAT5(sh2=-) + EpoR(Y343=-:-) + water(p=P)");
});

test("a dual site carries state and grip together on the instance, and the census counts its group", () => {
  const m = ok(HEAD5 + "rule w : EpoR(Y343=-) + water(p=P) -> EpoR(Y343=P) + water(p=-)\nrule r : STAT5(sh2=-) + EpoR(Y343=P:-) -> STAT5(sh2=1) + EpoR(Y343=P:1)\nmix : EpoR, STAT5, water(p=P)");
  let st = S.initialState(m);
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["w"]);          // bare: nothing to grip yet
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.equal(st.instances[0].sites.Y343, "P");
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.equal(st.instances[0].sites.Y343, "P@STAT5#1.sh2");
  assert.equal(S.stateOf(st.instances[0].sites.Y343), "P");
  assert.equal(S.linkOf(st.instances[0].sites.Y343), "STAT5#1.sh2");
  assert.deepEqual(S.bonds(m, st), [{ a: { id: "EpoR#1", site: "Y343" }, b: { id: "STAT5#1", site: "sh2" } }]);
  assert.deepEqual(S.groupCensus(m, st), { P: 1 });
});

test("the off switch: the full pathway and its termination run in twenty-one events; every phosphate is accounted for", () => {
  const m = ok(OFF);
  const st = walk(m, OFFPATH);
  assert.equal(st.step, 21);
  assert.deepEqual(S.enabled(m, st), []);
  assert.deepEqual(S.groupCensus(m, st), { P: 6 });                     // 6 ATP gammas, wherever they are now
  assert.deepEqual(st.instances.filter(i => i.agent === "JAK2").map(i => i.sites.Y1007), ["-", "-"]);     // both kinases off
  assert.deepEqual(st.instances.filter(i => i.agent === "water").map(i => i.sites.p), ["P", "P", "P"]);   // three went to water
  assert.equal(st.instances.find(i => i.id === "EpoR#1").sites.Y343, "-");                                // the address erased
  assert.equal(st.instances.find(i => i.id === "EpoR#1").sites.Y429, "P@SHP1#1.sh2");                      // SHP-1 still docked
  assert.equal(st.instances.find(i => i.id === "STAT5#1").sites.dim, "STAT5#2.dim");                       // the record remains
});

test("the kinase that writes the address is switched off by what docks there: no off until SHP-1 is docked; a shielded tyrosine is not stripped", () => {
  const m = ok(OFF);
  let st = walk(m, OFFPATH.slice(0, 17));                   // tail429 written, SHP-1 not yet docked
  assert.ok(!S.enabled(m, st).some(f => f.rule === "off" || f.rule === "off_across"));
  st = walk(m, [...PATH.slice(0, 10), "tail429", "recruit_shp"]);   // STAT5#1 still gripping Y343
  assert.ok(!S.enabled(m, st).some(f => f.rule === "clear343"));
  assert.ok(S.enabled(m, st).some(f => f.rule === "off"));
});

test("the rung-3 rules still appear verbatim in the rung-5 file", () => {
  const rules = src => src.split("\n").map(l => l.replace(/#.*$/, "").trim()).filter(l => l.startsWith("rule ") || l.startsWith("->"));
  const r3 = rules(BRAKE), r5 = rules(OFF);
  for (const l of r3) assert.ok(r5.includes(l), "missing in rung 5: " + l);
});

test("layoutMix: a dual site is one site (not two), and its grip becomes an arc like any bond", () => {
  const m = ok(OFF);
  const st = walk(m, PATH.slice(0, 10));
  const L = R.layoutMix(m, st.instances, 1000, 420);
  const epor = L.cards.find(c => c.id === "EpoR#1");
  assert.deepEqual(epor.sites.map(x => x.name), ["jak", "dim", "epo", "Y343", "Y429"]);
  const y = epor.sites.find(x => x.name === "Y343");
  assert.equal(y.kind, "dual"); assert.equal(y.state, "P"); assert.equal(y.link, "STAT5#1.sh2");
  assert.ok(L.bonds.some(b => b.key.includes("EpoR#1.Y343") && b.key.includes("STAT5#1.sh2")));
});

/* ---------------- rung 6: agents from sequence; an agent in parts ---------------- */

test("an agent may be declared in parts: a second line adds sites; the same site twice is refused; an empty second line is refused", () => {
  const m = ok("agent JAK2 : Y1007{-, P}\nagent JAK2 : jh2{braked, open}");
  assert.deepEqual(m.agentsByName.JAK2.sites.map(x => x.name), ["Y1007", "jh2"]);
  assert.equal(m.agents.length, 1);
  bad("agent JAK2 : Y1007{-, P}\nagent JAK2 : Y1007{-, P}", /already declared on `JAK2`/);
  bad("agent JAK2 : Y1007{-, P}\nagent JAK2", /a second line must add sites/);
});

test("a sequence state site is completed by a later grip into a dual site — the sequence says tyrosine, the model says who grips it", () => {
  const m = ok("agent EpoR : Y368{-, P}\nagent STAT5 : sh2[EpoR.Y368]\nagent EpoR : Y368[STAT5.sh2]");
  const y = m.agentsByName.EpoR.sitesByName.Y368;
  assert.equal(y.kind, "dual"); assert.deepEqual(y.states, ["-", "P"]); assert.deepEqual(y.partners, [{ agent: "STAT5", site: "sh2" }]);
  const m2 = ok("agent STAT5 : sh2[EpoR.Y368]\nagent EpoR : Y368[STAT5.sh2]\nagent EpoR : Y368{-, P}");
  assert.equal(m2.agentsByName.EpoR.sitesByName.Y368.kind, "dual");
  bad("agent EpoR : Y368{P}\nagent STAT5 : sh2[EpoR.Y368]\nagent EpoR : Y368[STAT5.sh2]", /cannot be gripped — it has no bare state/);
  bad("agent STAT5 : sh2[EpoR.Y368]\nagent EpoR : Y368[STAT5.sh2]\nagent EpoR : Y368{P}", /must include `-`/);
});

test("a bad second line drops only that line; the agent as declared before stands", () => {
  const m = S.parseModel("agent JAK2 : Y1007{-, P}\nagent JAK2 : jh2{braked, open}, Y1007{-, P}\nagent JAK2 : V617{V, F}");
  assert.equal(m.errors.length, 1);
  assert.deepEqual(m.agentsByName.JAK2.sites.map(x => x.name), ["Y1007", "V617"]);
});

test("jak2-sequence: the pathway and its termination run as in rung 5, on sites named from the human sequence", () => {
  const m = ok(SEQ);
  assert.ok(m.agents.some(a => a.name === "EpoR_W439X"));                               // generated, unused here
  assert.equal(m.agentsByName.EpoR.sitesByName.Y368.kind, "dual");
  assert.equal(m.agentsByName.JAK2.sitesByName.V617.kind, "state");
  const st = walk(m, [...PATH, "tail454", "recruit_shp", "off", "off_across", "clear368"]);
  assert.equal(st.step, 21);
  assert.deepEqual(S.enabled(m, st), []);
  assert.deepEqual(S.groupCensus(m, st), { P: 6 });
});

test("pfcp: the truncated receptor keeps Y368 and has no Y454 — STAT5 still pairs, SHP-1 never docks, nothing can switch the signal off", () => {
  const m = ok(PFCP);
  const r = m.agentsByName.EpoR_W439X;
  assert.ok(r.sitesByName.Y368 && !r.sitesByName.Y454);
  assert.ok(!S.initialState(m).instances.some(i => i.agent === "EpoR"));
  assert.ok(!m.rules.some(x => /off|recruit_shp|tail454|clear368/.test(x.name)));
  const st = walk(m, PATH);
  assert.equal(st.instances.find(i => i.id === "STAT5#1").sites.dim, "STAT5#2.dim");
  assert.deepEqual(st.instances.filter(i => i.agent === "JAK2").map(i => i.sites.Y1007), ["P", "P"]);
  assert.equal(st.instances.find(i => i.agent === "SHP1").sites.sh2, undefined);         // it has no grip site to be bound by
  assert.ok(S.enabled(m, st).every(f => f.rule === "tail"));                              // the only thing left is writing more signal
});

test("a rule that names the lost residue on the truncated receptor is refused with the site's name", () => {
  bad(PFCP + "\nrule tail454 : JAK2(rec=1, Y1007=P) + EpoR_W439X(jak=1, Y454=-) + ATP(gamma=P) -> JAK2(rec=1, Y1007=P) + EpoR_W439X(jak=1, Y454=P) + ATP(gamma=-)", /agent `EpoR_W439X` has no site `Y454`/);
});

test("the seam is tested, not trusted: both rung-6 files contain Strangschrift's generated block verbatim", (t) => {
  const SG = path.join(__dirname, "..", "Strangschrift");
  if (!fs.existsSync(path.join(SG, "strangschrift-schalt.js"))) return t.skip("Strangschrift not checked out beside Schaltwerk");
  const Strang = require(path.join(SG, "strangschrift.js"));
  const X = require(path.join(SG, "strangschrift-schalt.js"));
  const parsed = Strang.parseModel(fs.readFileSync(path.join(SG, "examples", "jak2-sites.strang"), "utf8"));
  assert.deepEqual(parsed.errors, []);
  const block = X.toSchalt(parsed, { source: "jak2-sites.strang" });
  assert.ok(SEQ.includes(block), "jak2-sequence.schalt drifted from the generator");
  assert.ok(PFCP.includes(block), "pfcp.schalt drifted from the generator");
  assert.ok(LOOP.includes(block), "jak2-loop.schalt drifted from the generator");
  assert.ok(TURN.includes(block), "jak2-turnover.schalt drifted from the generator");
});

/* ---------------- rung 7: factors, and the hand-off back ---------------- */

test("factor: a named complex, parsed like a rule's left side (patterns and bonds); errors as for rules", () => {
  const m = ok(HEAD5 + "factor pair : x\nfactor P2 = STAT5(sh2=1) + EpoR(Y343=P:1)".replace("factor pair : x\n", ""));
  assert.equal(m.factors.length, 1);
  assert.deepEqual(m.factors[0].pats.map(p => p.agent), ["STAT5", "EpoR"]);
  bad(HEAD5 + "factor P2 = STAT5(sh2=1) + EpoR(Y343=P:1)\nfactor P2 = STAT5", /already declared/);
  bad(HEAD5 + "factor P2 = STAT5(sh2=1) + EpoR(Y343=P:2)", /appears once/);
  bad(HEAD5 + "factor P2 = Nope", /unknown agent/);
});

test("factors(): the count is of distinct SETS — a symmetric pair matched both ways round is one complex", () => {
  const m = ok(SEQ);
  assert.deepEqual(S.factors(m, S.initialState(m)), [{ name: "STAT5pair", count: 0, sets: [] }]);
  const st = walk(m, PATH);
  assert.deepEqual(S.factors(m, st), [{ name: "STAT5pair", count: 1, sets: [["STAT5#1", "STAT5#2"]] }]);
  // half-way: two phosphorylated STATs that have not paired are not the factor
  const mid = walk(m, PATH.slice(0, 15));
  assert.equal(S.factors(m, mid)[0].count, 0);
});

test("replay fires the first enabled firing of each named rule in order, and says where it cannot", () => {
  const m = ok(SEQ);
  const st = SX.replay(m, PATH);
  assert.equal(st.step, 16);
  assert.throws(() => SX.replay(m, ["dock", "transphos"]), /after 1 event, `transphos` is not enabled \(enabled: dock, pair\)/);
});

test("toStrang writes one present line per factor, names the run, and is deterministic", () => {
  const m = ok(SEQ);
  const t0 = SX.toStrang(m, S.initialState(m), { source: "jak2-sequence.schalt" });
  assert.match(t0, /after 0 events \(the starting mix\)/);
  assert.match(t0, /\npresent STAT5pair = 0   # none in this mix\n/);
  const t1 = SX.toStrang(m, SX.replay(m, PATH), { source: "jak2-sequence.schalt" });
  assert.match(t1, /after 16 events \(dock, dock, pair, bridge, release, release, transphos, transphos, tail, recruit, activate, leave, recruit, activate, leave, dimerise\)/);
  assert.match(t1, /\npresent STAT5pair = 1   # STAT5#1\+STAT5#2\n/);
  assert.equal(t1, SX.toStrang(m, SX.replay(m, PATH), { source: "jak2-sequence.schalt" }));
});

test("the disease makes the factor without the hormone: pfcp and V617F both reach present = 1 with no EPO in the mix", () => {
  const pf = ok(PFCP);
  assert.equal(S.factors(pf, SX.replay(pf, PATH))[0].count, 1);
  const pv = ok(SEQ.replace("mix : JAK2(V617=V) * 2, EpoR * 2, STAT5 * 2, SHP1 * 1, EPO * 1, ATP * 6, water * 3", "mix : JAK2(V617=F) * 2, EpoR * 2, STAT5 * 2, SHP1 * 1, ATP * 6, water * 3"));
  const st = SX.replay(pv, ["dock", "dock", "pair", "V617F", "V617F", "transphos", "transphos", "tail", "recruit", "activate", "leave", "recruit", "activate", "leave", "dimerise"]);
  assert.equal(S.factors(pv, st)[0].count, 1);
  assert.ok(!st.instances.some(i => i.agent === "EPO"));
});

test("the seam back: Strangschrift's stat5-target.strang carries this generator's block verbatim", (t) => {
  const f = path.join(__dirname, "..", "Strangschrift", "examples", "stat5-target.strang");
  if (!fs.existsSync(f)) return t.skip("Strangschrift not checked out beside Schaltwerk");
  const block = SX.toStrang(ok(SEQ), SX.replay(ok(SEQ), PATH), { source: "jak2-sequence.schalt" });
  assert.ok(fs.readFileSync(f, "utf8").includes(block), "stat5-target.strang drifted from the generator — regenerate the block");
});

/* ---------------- rung 8: creation — the loop through the nucleus ---------------- */

const HEAD8 = `agent STAT5 : Y694{-, P}, dim[STAT5.dim]
agent SOCS1 : sh2[JAK2.Y1007]
agent JAK2  : Y1007{-, P}[SOCS1.sh2]
agent ATP   : alpha{P}, beta{P}, gamma{P, -}
`;

test("a rule may create agents: the right side lists more than the left; the extras are born with default states", () => {
  const m = ok(HEAD8 + "rule express : STAT5(Y694=P, dim=1) + STAT5(Y694=P, dim=1) -> STAT5(Y694=P, dim=1) + STAT5(Y694=P, dim=1) + SOCS1");
  const r = m.rules[0];
  assert.deepEqual(r.creates, [{ idx: 2, agent: "SOCS1", sites: {} }]);
  assert.deepEqual(r.context.map(c => c.agent), ["STAT5", "STAT5"]);
  assert.deepEqual(r.changes, []); assert.deepEqual(r.binds, []);
});

test("the birth laws: born unbound, born bare (no group from nothing), and defaults that carry a group must be overridden", () => {
  bad(HEAD8 + "rule x : STAT5 -> STAT5 + SOCS1(sh2=1)", /born unbound/);
  bad(HEAD8 + "rule x : STAT5 -> STAT5 + JAK2(Y1007=P)", /carrying P on Y1007/);
  bad(HEAD8 + "rule x : STAT5 -> STAT5 + ATP", /gamma defaults to P — say `gamma=-`/);
  ok(HEAD8 + "rule x : STAT5 -> STAT5 + ATP(gamma=-)");          // ADP can be made; ATP cannot
  bad(HEAD8 + "rule x : STAT5 -> SOCS1 + STAT5", /reappear on the right in the same order/);
  bad(HEAD8 + "rule x : STAT5 + SOCS1 -> STAT5", /an agent that goes is written `-SOCS1` in its place/);
});

test("firing a creation adds a numbered instance, never reusing a number; the event says new; the census is unchanged", () => {
  const m = ok(HEAD8 + "rule express : STAT5(Y694=P, dim=1) + STAT5(Y694=P, dim=1) -> STAT5(Y694=P, dim=1) + STAT5(Y694=P, dim=1) + SOCS1\nrule pair : STAT5(dim=-) + STAT5(dim=-) -> STAT5(dim=1) + STAT5(dim=1)\nmix : STAT5(Y694=P) * 2, SOCS1");
  let st = S.initialState(m);
  st = S.fire(m, st, S.enabled(m, st).find(f => f.rule === "pair")).state;
  const en = S.enabled(m, st).filter(f => f.rule === "express");
  assert.equal(en.length, 1);                                       // the symmetric pair is one firing
  const r = S.fire(m, st, en[0]);
  assert.deepEqual(r.events.map(S.describeEvent), ["new: SOCS1#2"]);
  assert.equal(r.state.instances.length, 4);
  assert.deepEqual(r.state.instances[3], { id: "SOCS1#2", agent: "SOCS1", sites: { sh2: "-" } });
  assert.equal(r.state.trace[1].instances.length, 3);               // context + the newborn
  const r2 = S.fire(m, r.state, S.enabled(m, r.state).find(f => f.rule === "express"));
  assert.equal(r2.state.instances[4].id, "SOCS1#3");
  assert.deepEqual(S.groupCensus(m, r2.state), { P: 2 });
  assert.equal(st.instances.length, 3);                             // the old state untouched
});

test("jak2-loop: the pair is read, not spent; SOCS1 arrives and holds the loop; a held kinase cannot write", () => {
  const m = ok(LOOP);
  assert.equal(m.agentsByName.JAK2.sitesByName.Y1007.kind, "dual");
  assert.ok(!S.initialState(m).instances.some(i => i.agent === "SOCS1"));
  let st = walk(m, PATH);
  assert.deepEqual([...new Set(S.enabled(m, st).map(f => f.rule))], ["tail", "express", "tail454"]);
  st = walk(m, [...PATH, "express", "silence"]);
  assert.equal(st.instances.find(i => i.id === "SOCS1#1").sites.sh2, "JAK2#1.Y1007");
  assert.equal(st.instances.find(i => i.id === "JAK2#1").sites.Y1007, "P@SOCS1#1.sh2");
  assert.ok(S.enabled(m, st).some(f => f.rule === "tail454"));       // the other kinase is still free
  st = walk(m, [...PATH, "express", "silence", "express", "silence"]);
  assert.deepEqual([...new Set(S.enabled(m, st).map(f => f.rule))], ["express"]);   // only the gene keeps being read
  assert.deepEqual(S.groupCensus(m, st), { P: 6 });
  assert.equal(S.factors(m, st)[0].count, 1);
});

test("two off switches, one address: SHP-1 strips only a free loop, so a loop held by SOCS1 stays phosphorylated", () => {
  const m = ok(LOOP);
  const st = walk(m, [...PATH, "express", "silence", "tail454", "recruit_shp"]);   // JAK2#1 held; JAK2#2 free wrote the address
  const offs = S.enabled(m, st).filter(f => /^off/.test(f.rule));
  assert.ok(offs.length > 0);
  for (const f of offs) assert.ok(!f.instances.includes("JAK2#1"), "a held loop must not be stripped");
});

/* ---------------- rung 9: destruction — nothing leaves the census ---------------- */

const HEAD9 = `agent SOCS1 : sh2[JAK2.Y1007]
agent JAK2  : Y1007{-, P}[SOCS1.sh2], rec[EpoR.jak]
agent EpoR  : jak[JAK2.rec]
agent water : p{-, P}
`;

test("-Name in the left's position destroys that agent; the marker must sit where the agent sits and name it", () => {
  const m = ok(HEAD9 + "rule d : SOCS1(sh2=1) + JAK2(Y1007=P:1, rec=2) + EpoR(jak=2) + water(p=-) -> SOCS1(sh2=-) + -JAK2 + EpoR(jak=-) + water(p=P)");
  const r = m.rules[0];
  assert.deepEqual(r.destroys, [{ idx: 1, agent: "JAK2" }]);
  assert.equal(r.unbinds.length, 2);
  assert.deepEqual(r.transfers.map(t => `${t.from.agent}.${t.from.site}>${t.to.agent}.${t.to.site}`), ["JAK2.Y1007>water.p"]);
  assert.deepEqual(r.context, []);
  bad(HEAD9 + "rule d : SOCS1 + JAK2(Y1007=-, rec=-) -> -SOCS1 + -EpoR", /`-EpoR` stands where the left has JAK2/);
  bad(HEAD9 + "rule d : SOCS1 -> SOCS1 + -JAK2", /no agent on the left to destroy/);
  bad(HEAD9 + "rule d : SOCS1 + JAK2(Y1007=-, rec=-) -> SOCS1", /an agent that goes is written `-JAK2` in its place/);
});

test("a destroyed agent takes no bonds with it: each link must be shown bare or named and broken; `bound` is not enough", () => {
  bad(HEAD9 + "rule d : SOCS1(sh2=1) + JAK2(Y1007=P:1) + water(p=-) -> SOCS1(sh2=-) + -JAK2 + water(p=P)", /without saying whether its rec is bound/);
  bad(HEAD9 + "rule d : JAK2(Y1007=-, rec=bound) -> -JAK2", /only known as `bound` — name the bond/);
  ok(HEAD9 + "rule d : JAK2(Y1007=-, rec=-) -> -JAK2");                                   // bare and unbound: it may simply go
  ok(HEAD9 + "rule d : JAK2(Y1007=-, rec=1) + EpoR(jak=1) -> -JAK2 + EpoR(jak=-)");       // its bond broken from the other end
  ok(HEAD9 + "rule d : JAK2(Y1007=-, rec=1) + EpoR(jak=1) -> -JAK2 + -EpoR");             // or both ends go together
});

test("a destroyed agent's groups must go somewhere: unstated is refused, lost is refused, moved is accepted", () => {
  bad(HEAD9 + "rule d : JAK2(rec=-, Y1007=:-) -> -JAK2", /without saying what its Y1007 carries/);
  bad(HEAD9 + "rule d : JAK2(rec=-, Y1007=P:-) -> -JAK2", /loses a P .*a destroyed agent's groups too/);
  ok(HEAD9 + "rule d : JAK2(rec=-, Y1007=P:-) + water(p=-) -> -JAK2 + water(p=P)");
});

test("firing a destruction removes the instance, clears the other ends, and the census is unchanged", () => {
  const m = ok(HEAD9 + "rule dock : JAK2(rec=-) + EpoR(jak=-) -> JAK2(rec=1) + EpoR(jak=1)\nrule d : JAK2(Y1007=P:-, rec=1) + EpoR(jak=1) + water(p=-) -> -JAK2 + EpoR(jak=-) + water(p=P)\nmix : JAK2(Y1007=P), EpoR, water");
  let st = S.initialState(m);
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.deepEqual(S.groupCensus(m, st), { P: 1 });
  const en = S.enabled(m, st);
  assert.deepEqual(en.map(f => f.rule), ["d"]);
  const r = S.fire(m, st, en[0]);
  assert.deepEqual(r.events.map(S.describeEvent), ["P: JAK2#1.Y1007 → water#1.p", "break: JAK2#1.rec — EpoR#1.jak", "gone: JAK2#1"]);
  assert.deepEqual(r.state.instances.map(i => i.id), ["EpoR#1", "water#1"]);
  assert.equal(r.state.instances[0].sites.jak, "-");
  assert.deepEqual(S.groupCensus(m, r.state), { P: 1 });
  assert.equal(st.instances.length, 3);                           // the old state untouched
  assert.throws(() => S.fire(m, r.state, en[0]), /not enabled/);
});

test("jak2-turnover: the loop closes — both kinases are destroyed, the receptors keep their hormone and lose their kinases, six phosphates remain", () => {
  const m = ok(TURN);
  const cycle = ["express", "silence", "degrade"];
  let st = walk(m, [...PATH, ...cycle]);
  assert.deepEqual(st.instances.filter(i => i.agent === "JAK2").map(i => i.id), ["JAK2#2"]);
  assert.equal(st.instances.find(i => i.id === "EpoR#1").sites.jak, "-");
  assert.equal(st.instances.find(i => i.id === "SOCS1#1").sites.sh2, "-");
  st = walk(m, [...PATH, ...cycle, ...cycle]);
  assert.equal(st.instances.filter(i => i.agent === "JAK2").length, 0);
  assert.deepEqual([...new Set(S.enabled(m, st).map(f => f.rule))], ["express"]);
  assert.deepEqual(S.groupCensus(m, st), { P: 6 });
  assert.equal(st.instances.filter(i => i.agent === "water" && i.sites.p === "P").length, 2);
  assert.ok(st.instances.filter(i => i.agent === "EpoR").every(i => i.sites.epo !== "-"));   // the hormone still bridges
  assert.equal(S.factors(m, st)[0].count, 1);                                               // the record remains
});

/* ---------------- rung 10a: pools — a choice among identical things is not a choice ---------------- */

test("poolKey: same agent, same states, no bonds — a bound molecule is in no pool", () => {
  const m = ok(SEQ);
  const st = S.initialState(m);
  assert.equal(S.poolKey(m, st.instances.find(i => i.id === "ATP#1")), "ATP(alpha=P,beta=P,gamma=P)");
  assert.equal(S.poolKey(m, st.instances.find(i => i.id === "JAK2#1")), "JAK2(V617=V,Y1007=-,jh2=braked)");
  const docked = walk(m, ["dock"]);
  assert.equal(S.poolKey(m, docked.instances.find(i => i.id === "JAK2#1")), null);
  assert.equal(S.poolKey(m, docked.instances.find(i => i.id === "JAK2#2")), "JAK2(V617=V,Y1007=-,jh2=braked)");
});

test("pools: ids grouped in order of first appearance; a state change moves a molecule to another pool", () => {
  const m = ok(KINASE);
  let st = S.initialState(m);
  assert.deepEqual(S.pools(m, st).map(p => [p.key, p.ids.length]), [["kinase", 1], ["ATP(alpha=P,beta=P,gamma=P)", 3], ["substrate(Y=-)", 2]]);
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.deepEqual(S.pools(m, st).map(p => p.ids.length), [1, 1, 2, 1, 1]);
  assert.ok(S.pools(m, st).some(p => p.key === "ATP(alpha=P,beta=P,gamma=-)" && p.ids[0] === "ATP#1"));
});

test("enabledPooled: six concrete firings fold into one that says 6 ways; the concrete list is untouched", () => {
  const m = ok(KINASE);
  const st = S.initialState(m);
  assert.equal(S.enabled(m, st).length, 6);
  const p = S.enabledPooled(m, st);
  assert.equal(p.length, 1);
  assert.equal(p[0].ways, 6);
  assert.equal(S.describePooled(p[0]), "phosphorylate : kinase#1 + ATP (any of 3) + substrate (any of 2)");
  assert.deepEqual(p[0].instances, ["kinase#1", "ATP#1", "substrate#1"]);    // a representative you can fire
  const r = S.fire(m, st, p[0]);
  assert.equal(S.enabledPooled(m, r.state)[0].ways, 2);
  assert.equal(S.describePooled(S.enabledPooled(m, r.state)[0]), "phosphorylate : kinase#1 + ATP (any of 2) + substrate#2");
});

test("enabledPooled keeps apart what is not interchangeable: a bound receptor is named, free ones are pooled", () => {
  const m = ok(SEQ);
  const st = walk(m, ["dock"]);
  const p = S.enabledPooled(m, st);
  assert.deepEqual(p.map(S.describePooled), ["dock : JAK2#2 + EpoR#2", "pair : EpoR#1 + EpoR#2"]);
  const p0 = S.enabledPooled(m, S.initialState(m));
  assert.deepEqual(p0.map(f => [S.describePooled(f), f.ways]), [["dock : JAK2 (any of 2) + EpoR (any of 2)", 4], ["pair : EpoR (any of 2) + EpoR (any of 2)", 1]]);
});

/* ---------------- rung 10b: strands and the cursor — transcription as events ---------------- */

const HEAD10 = `strand gene = dna TAC
strand transcript = rna
agent pol : on<gene>, out<transcript>
`;
const RULES10 = `rule initiate  : pol(on=-, out=-) + gene  ->  pol(on=@1, out=@1) + gene + transcript
rule read_T    : pol(on=T, out=end)  ->  pol(on=+1, out=+A)
rule read_A    : pol(on=A, out=end)  ->  pol(on=+1, out=+U)
rule read_C    : pol(on=C, out=end)  ->  pol(on=+1, out=+G)
rule terminate : pol(on=end, out=end)  ->  pol(on=-, out=-)
mix : gene, pol
`;
const runOut = (m, max = 100) => { let st = S.initialState(m); for (let i = 0; i < max; i++) { const en = S.enabled(m, st); if (!en.length) break; st = S.fire(m, st, en[0]).state; } return st; };

test("strand: an agent with a sequence and no sites; letters checked against the polymer; an empty type is allowed", () => {
  const m = ok(HEAD10);
  const g = m.agentsByName.gene;
  assert.equal(g.kind, "strand"); assert.equal(g.polymer, "dna"); assert.equal(g.seq, "TAC"); assert.deepEqual(g.sites, []);
  assert.equal(m.agentsByName.transcript.seq, "");
  assert.equal(S.initialState(ok(HEAD10 + "mix : gene")).instances[0].seq, "TAC");
  bad("strand g = dna TAU", /'U' is not a DNA letter/);
  bad("strand g = rna ATG", /'T' is not a RNA letter/);
  bad("strand g = protein MK", /needs a polymer/);
  bad("strand g = dna A\nagent g : x{-, P}", /is a strand — a strand carries a sequence and has no sites/);
  bad(HEAD10 + "rule r : gene(on=-) -> gene", /a strand has no sites/);
});

test("cursor site: on<Strand> must name a strand; its value asks on the left and acts on the right", () => {
  bad("agent pol : on<gene>", /there is no strand `gene`/);
  bad("agent q\nagent pol : on<q>", /which is not a strand/);
  const m = ok(HEAD10);
  assert.equal(m.agentsByName.pol.sitesByName.on.kind, "cursor");
  assert.equal(m.agentsByName.pol.sitesByName.on.strand, "gene");
  bad(HEAD10 + "rule x : pol(on=@1) + gene -> pol(on=@1) + gene", /acts; on the left of -> a cursor asks/);
  bad(HEAD10 + "rule x : pol(on=T) -> pol(on=T)", /asks a question; on the right of -> a cursor acts/);
  bad(HEAD10 + "rule x : pol(on=U) -> pol(on=+1)", /is a cursor — write/);          // U is not a DNA letter
  bad(HEAD10 + "rule x : pol(out=end) -> pol(out=+T)", /is a cursor — write/);      // T is not an RNA letter
});

test("every act needs its question: attach from free, advance past a letter, write at the end, release from a hold", () => {
  bad(HEAD10 + "rule x : pol(on=-) -> pol(on=+1)", /advances past a letter/);
  bad(HEAD10 + "rule x : pol(on=end) -> pol(on=+1)", /advances past a letter/);
  bad(HEAD10 + "rule x : pol(on=T) -> pol(out=+A)", /acts on the right but asks nothing on the left/);
  bad(HEAD10 + "rule x : pol(on=T, out=A) -> pol(on=+1, out=+U)", /writes at the end of a strand/);
  bad(HEAD10 + "rule x : pol(on=T) -> pol(on=@1)", /attaches a cursor that is not free/);
  bad(HEAD10 + "rule x : pol(on=-) -> pol(on=@1)", /must hold exactly one gene to attach to \(it holds 0\)/);
  bad(HEAD10 + "rule x : pol(on=-) + gene + gene -> pol(on=@1) + gene + gene", /it holds 2/);
  ok(HEAD10 + "rule x : pol(on=-) + gene -> pol(on=@1) + gene");
  ok(HEAD10 + "rule x : pol(on=end) -> pol(on=-)");
});

test("a strand with letters is not made from nothing; an empty strand type is; a strand is not destroyed yet", () => {
  bad(HEAD10 + "rule x : pol -> pol + gene", /a strand with a sequence is not made from nothing/);
  ok(HEAD10 + "rule x : pol -> pol + transcript");
  bad(HEAD10 + "rule x : pol + gene -> pol + -gene", /destroying a strand is not in the language yet/);
});

test("the token game transcribes: attach, read T→A, A→U, C→G, step, release — and the strand grew by what was written", () => {
  const m = ok(HEAD10 + RULES10);
  let st = S.initialState(m);
  const r1 = S.fire(m, st, S.enabled(m, st)[0]);
  assert.deepEqual(r1.events.map(S.describeEvent), ["new: transcript#1", "pol#1.on on gene#1 at 1", "pol#1.out on transcript#1 at 1"]);
  st = r1.state;
  assert.equal(st.instances.find(i => i.id === "pol#1").sites.on, "gene#1^1");
  assert.deepEqual(S.cursorOf(st.instances.find(i => i.id === "pol#1").sites.out), { strand: "transcript#1", pos: 1 });
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["read_T"]);                     // the letter under the cursor decides
  const r2 = S.fire(m, st, S.enabled(m, st)[0]);
  assert.deepEqual(r2.events.map(S.describeEvent), ["pol#1.on → 2", "A → transcript#1 (now 1)"]);
  st = r2.state;
  assert.equal(st.instances.find(i => i.id === "transcript#1").seq, "A");
  assert.equal(r1.state.instances.find(i => i.id === "transcript#1").seq, "");        // the old state untouched
  st = runOut(m, 5);
  assert.equal(st.instances.find(i => i.id === "transcript#1").seq, "AUG");
  assert.deepEqual(S.enabled(m, st).map(f => f.rule), ["initiate"]);                   // released — and may take hold again
  assert.equal(st.instances.find(i => i.id === "pol#1").sites.on, "-");
});

test("the seam, both registers: the transcript the game writes equals Strangschrift's computed transcribe of the coding strand", (t) => {
  const SG = path.join(__dirname, "..", "Strangschrift");
  if (!fs.existsSync(path.join(SG, "strangschrift.js"))) return t.skip("Strangschrift not checked out beside Schaltwerk");
  const Strang = require(path.join(SG, "strangschrift.js"));
  const X = require(path.join(SG, "strangschrift-schalt.js"));
  const parsed = Strang.parseModel(fs.readFileSync(path.join(SG, "examples", "stat5-target.strang"), "utf8"));
  const gene = X.strandsOf(parsed)[0];
  assert.equal(gene.name, "target");
  const m = ok(TX);
  assert.equal(m.agentsByName.target.seq, gene.template);
  const st = runOut(m, 20);                                                            // initiate + 18 letters + terminate
  assert.equal(st.step, 20);
  const transcript = st.instances.find(i => i.agent === "transcript").seq;
  assert.equal(transcript, Strang.transcribe(gene.coding.split("")).join(""));
  assert.equal(transcript, "AUGGCAUUUGGGUGCUAA");
  // and the block is the generator's, verbatim
  assert.ok(TX.includes(X.toSchalt(parsed, { source: "stat5-target.strang" })), "transcription.schalt drifted from the generator");
  // write the pairing wrong and the check catches it
  const wrong = ok(TX.replace("pol(on=+1, out=+A)", "pol(on=+1, out=+U)"));
  assert.notEqual(runOut(wrong, 20).instances.find(i => i.agent === "transcript").seq, "AUGGCAUUUGGGUGCUAA");
});

test("pools and cursors: a held strand and a holding polymerase are not pooled; released, the gene is again", () => {
  const m = ok(HEAD10 + RULES10.replace("mix : gene, pol", "mix : gene * 2, pol"));
  let st = S.initialState(m);
  assert.deepEqual(S.pools(m, st).map(p => [p.key, p.ids.length]), [["gene=TAC", 2], ["pol", 1]]);
  st = S.fire(m, st, S.enabled(m, st)[0]).state;
  assert.deepEqual(S.pools(m, st).map(p => [p.key, p.ids.length]), [["gene=TAC", 1]]);   // gene#1 and transcript#1 held, pol holding
  assert.deepEqual([...S.heldStrands(st)], ["gene#1", "transcript#1"]);
});

test("layoutMix: a strand card carries its tiles and window; a cursor becomes a connector to the tile under it", () => {
  const m = ok(TX);
  let st = S.initialState(m);
  for (let i = 0; i < 5; i++) st = S.fire(m, st, S.enabled(m, st)[0]).state;         // initiate + 4 letters
  const L = R.layoutMix(m, st.instances, 1000, 420);
  const gene = L.cards.find(c => c.agent === "target");
  assert.equal(gene.strand.seq.length, 18); assert.equal(gene.strand.slots, 19); assert.equal(gene.strand.start, 1);
  const tx = L.cards.find(c => c.agent === "transcript");
  assert.equal(tx.strand.seq, "AUGG");
  assert.equal(L.links.length, 2);
  const onLink = L.links.find(l => l.site === "on");
  assert.equal(onLink.pos, 5); assert.equal(onLink.atEnd, false);
  assert.equal(L.links.find(l => l.site === "out").atEnd, true);
  const pol = L.cards.find(c => c.agent === "pol");
  assert.equal(pol.sites[0].kind, "cursor"); assert.deepEqual(pol.sites[0].cursor, { strand: "target#1", pos: 5 });
});

/* ---------------- the corpus ---------------- */

test("every on-disk .schalt example parses clean and has a mix", () => {
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".schalt"))) {
    const m = ok(fs.readFileSync(path.join(DIR, f), "utf8"));
    assert.ok(m.mix, f + " has no mix");
  }
});

/* ---------------- rung 10s: the switch — five answers, declared; that each rule can play its role, computed ---------------- */

const SW_HEAD = BRAKE.replace(/\nswitch[^\n]*\n/, "\n");   // the rung-3 rulebook without its switch line
const sw = extra => ok(SW_HEAD.replace(/\nmix :/, "\n" + extra + "\nmix :"));
const swBad = (extra, re) => bad(SW_HEAD.replace(/\nmix :/, "\n" + extra + "\nmix :"), re);

test("switch: parsed, roles recorded, missing roles listed as holes", () => {
  const m = sw("switch brake : holds JAK2.jh2=braked, on release, does transphos, fault V617F breaks holds");
  assert.equal(m.switches.length, 1);
  const w = m.switches[0];
  assert.deepEqual(w.holds, { agent: "JAK2", site: "jh2", state: "braked" });
  assert.equal(w.on.rule, "release"); assert.equal(w.does.rule, "transphos"); assert.equal(w.fault.rule, "V617F");
  assert.deepEqual(w.holes, ["off"]);
  assert.deepEqual(sw("switch s : holds JAK2.jh2=braked").switches[0].holes, ["on", "off", "does"]);
});

test("switch: holds is required and must be a real state of a real state site", () => {
  swBad("switch s : on release", /says nothing about what holds it off/);
  swBad("switch s : holds Nope.jh2=braked", /unknown agent `Nope`/);
  swBad("switch s : holds JAK2.nope=braked", /has no site `nope`/);
  swBad("switch s : holds JAK2.jh2=shut", /has no state `shut`/);
  swBad("switch s : holds JAK2.rec=braked", /is a link site/);
  swBad("switch s : holds JAK2.jh2=braked, holds JAK2.jh2=open", /names `holds` twice/);
  swBad("switch s : holds JAK2.jh2=braked, flip release", /expected one of/);
});

test("switch: on must move the held site; does must ask for it to have moved", () => {
  swBad("switch s : holds JAK2.jh2=braked, on dock", /`dock` does not move JAK2.jh2 off `braked`/);
  swBad("switch s : holds JAK2.jh2=braked, does dock", /`dock` never asks whether JAK2.jh2 has left `braked`/);
  swBad("switch s : holds JAK2.jh2=braked, on nope", /names rule `nope`, which is not declared/);
});

test("switch: the fault must move the held site with LESS than on needs — that is what bypassing the trigger means", () => {
  swBad("switch s : holds JAK2.jh2=braked, on release, fault dock breaks holds", /`dock` does not move JAK2.jh2 off `braked`/);
  swBad("switch s : holds JAK2.jh2=braked, fault V617F breaks holds", /needs an `on` rule to be compared with/);
  swBad("switch s : holds JAK2.jh2=braked, on release, fault release breaks holds", /does not bypass the trigger/);
  swBad("switch s : holds JAK2.jh2=braked, on release, fault V617F breaks off", /not in the language yet/);
});

test("switch: off must put the site back, or undo something does did", () => {
  const m = ok(OFF);
  const w = m.switches[0];
  assert.equal(w.off.rule, "off");
  assert.deepEqual(w.holes, []);
  bad(OFF.replace("off off,", "off dock,"), /`dock` neither puts JAK2.jh2 back to `braked` nor undoes anything `transphos` did/);
});

test("switchReport: healthy and disease files share the rulebook; only the disease file has the fault enabled at step 0", () => {
  const h = ok(BRAKE), d = ok(V617F);
  const rh = S.switchReport(h, S.initialState(h))[0], rd = S.switchReport(d, S.initialState(d))[0];
  assert.equal(rh.faultEnabled, false);
  assert.equal(rd.faultEnabled, true);
  assert.equal(rh.held, 2); assert.equal(rd.held, 2);           // both start braked — the fault has not fired yet
  assert.deepEqual(rd.roleOf, { release: "on", transphos: "does", V617F: "fault" });
  // fire the fault and the count of held molecules drops
  const f = S.enabled(d, S.initialState(d)).find(x => x.rule === "V617F");
  const after = S.fire(d, S.initialState(d), f, "chosen").state;
  assert.equal(S.switchReport(d, after)[0].held, 1);
});

/* ---------------- methylation: the group law on a label that is not P, and the eraser it refuses ----------------
   Every group in the corpus was a phosphate until `methylation.schalt`. These tests exist so that
   conservation cannot quietly become phosphate-specific, and so the two refusals the example documents
   stay refused. */

test("methylation: the group law is generic — a methyl is conserved exactly as a phosphate is", () => {
  const m = ok(METHYL);
  let st = S.initialState(m);
  assert.deepEqual(S.groupCensus(m, st), { M: 2 });
  const by = n => S.enabled(m, st).filter(f => f.rule === n);
  // 1 DNMT3A x 2 loaded SAM x 3 bare cytosines
  assert.equal(by("methylate").length, 6);
  assert.equal(by("excise").length, 0);
  st = S.fire(m, st, by("methylate")[0]).state;
  assert.deepEqual(S.groupCensus(m, st), { M: 2 });
  assert.equal(by("methylate").length, 2);
  assert.equal(by("excise").length, 2);
  st = S.fire(m, st, by("methylate")[0]).state;
  // the DONOR ran out, not the acceptor: a cytosine is still bare
  assert.equal(by("methylate").length, 0);
  assert.equal(by("excise").length, 4);
  assert.deepEqual(S.groupCensus(m, st), { M: 2 });
  assert.equal(st.instances.filter(i => i.agent === "cytosine" && i.sites.C5 === "-").length, 1);
});

test("methylation: the transfer and the catalyst are COMPUTED, same as rung 1", () => {
  const m = ok(METHYL);
  const r = m.rules.find(x => x.name === "methylate");
  assert.deepEqual(r.context.map(c => c.agent), ["DNMT3A"]);
  assert.equal(r.transfers.length, 1);
  assert.equal(r.transfers[0].group, "M");
  assert.equal(r.transfers[0].from.agent + "." + r.transfers[0].from.site, "SAM.methyl");
  assert.equal(r.transfers[0].to.agent + "." + r.transfers[0].to.site, "cytosine.C5");
});

test("methylation: oxidation in place is REFUSED — a group may be moved, never modified", () => {
  // TET oxidises 5mC to 5hmC: the carbon stays and its label changes. Conservation is over
  // labels, so the core reads that as an M lost. The refusal is the documented gap.
  bad(METHYL.replace("agent cytosine : C5{-, M}", "agent cytosine : C5{-, M, hm}\nagent TET")
            .replace("mix :", "rule oxidise : TET + cytosine(C5=M) -> TET + cytosine(C5=hm)\n\nmix :"),
      /rule `oxidise` loses a M/);
});

test("methylation: the only erasure the language can write is demolition — and the methyl survives it", () => {
  const m = ok(METHYL);
  let st = S.initialState(m);
  const by = n => S.enabled(m, st).filter(f => f.rule === n);
  st = S.fire(m, st, by("methylate")[0]).state;
  assert.equal(st.instances.filter(i => i.agent === "cytosine").length, 3);
  st = S.fire(m, st, by("excise")[0]).state;
  // the marked base is gone from the census of molecules, the mark is on water, nothing is lost
  assert.equal(st.instances.filter(i => i.agent === "cytosine").length, 2);
  assert.equal(st.instances.filter(i => i.agent === "water" && i.sites.m === "M").length, 1);
  assert.deepEqual(S.groupCensus(m, st), { M: 2 });
  st = S.fire(m, st, by("repair")[0]).state;
  // the replacement is born bare, so the sequence is back and the mark is not
  assert.equal(st.instances.filter(i => i.agent === "cytosine").length, 3);
  assert.equal(st.instances.filter(i => i.agent === "cytosine" && i.sites.C5 === "M").length, 0);
  assert.deepEqual(S.groupCensus(m, st), { M: 2 });
});

test("methylation: excising without somewhere to put the methyl is refused (rung 9's law, a second group)", () => {
  bad(METHYL.replace("rule excise    : TDG + cytosine(C5=M) + water(m=-) -> TDG + -cytosine + water(m=M)",
                     "rule excise    : TDG + cytosine(C5=M) -> TDG + -cytosine"),
      /without saying what its C5 carries|loses a M/);
});
