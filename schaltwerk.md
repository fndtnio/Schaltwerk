# Schaltwerk — a runnable language for molecular events

*Schalten* — to switch. *Werk* — works, mechanism. The switching works.

A cell's signalling is, at bottom, one move repeated: a group is handed from one molecule to
another, and the receiver then does something it could not do before. A kinase hands a
phosphate from ATP to a tyrosine; the phosphorylated protein binds, opens, walks, transcribes.
That move is the unit of mechanism, and there has been nothing to *look at* when it happens.
Textbooks describe it; pathway diagrams abstract it; simulators sum it into concentrations.
Schaltwerk draws it — one event, one group, moving.

## Where it sits

The Hamburg family runs sub-cell → cell → person. Schaltwerk is a level inside sub-cell that
neither neighbour covers:

| tool | the question | the object |
| --- | --- | --- |
| Strangschrift | what *is* this molecule? | a sequence; computed dogma; declared structure |
| **Schaltwerk** | what does this molecule *do to that one*? | agents with sites; declared rules; the token game |
| Strombild | *how much* is there over time? | stocks and flows; rate laws; accumulation |

The three compose by text, never by import. The strand an RNA polymerase agent will one day
walk along is a Strangschrift strand. The counts a long Schaltwerk run produces are Strombild
stocks. Sequence, event, quantity.

## What it is, formally

Rule-based modelling. Molecules are **agents**; an agent has **sites**; a site has a **state**,
holds a **bond** to a site on another agent, or — a dual site — both. A **rule** is a rewrite: agents in given
states, bound a given way, on the left, become agents in other states and bonds, on the right. A population of individual molecules is a **mix**, and a **firing** is one rule
matched onto distinct instances. This is the Kappa / BioNetGen formalism and should be read
as such — it is established, and worth knowing before inventing on top of it. Those tools
output species counts over time, which is Strombild's output; neither shows one event. The
gap Schaltwerk fills is the picture of the act, under the family's register discipline.

## The two registers (the whole design hangs on this)

- **DECLARED** — every rule. Mechanism cannot be derived from the names of things; you state
  it. The tool draws the claim and badges it *declared*.
- **COMPUTED** — what follows from the rules, exactly:
  - **enabled** — every firing possible in the mix as it stands (the injective matching —
    through bonds, so "the kinase on the receptor paired with mine" is a pattern). Two
    matchings that make the same concrete changes are one event;
  - **context** — an agent a rule needs and leaves unchanged. In rung 1 that is the kinase,
    which is the catalyst; in rung 2 it is also the two receptors, which are the scaffold.
    The language cannot tell a catalyst from a scaffold and does not try — it says *needed,
    unchanged* and lets the reader name it;
  - **transfer** — a group that leaves one site and arrives on another, in one rule;
  - **conservation** — a group that leaves must arrive, and vice versa. A rule that creates
    a phosphate from nothing, or loses one, is a validation error, not a drawing;
  - the state after a firing, and the running census of groups (constant, by construction).

### No rates

Rule-based tools demand a rate per rule, and every one would be a guess. Rung 1 is a **token
game**: a rule is enabled or it is not. You step the mix and watch what becomes possible.
*Which* enabled firing fires is a choice, so the choice is pushed out to the user — the list
is shown, you pick, or you press *step* and the trace records that the pick was random. A
rate, if one ever arrives, will be an explicit per-rule opt-in, badged, never a default.
Hold this: a demo that looks alive because the tool guessed is the failure mode.

## Design rule (held from the family)

Add a feature — a keyword, a check, a visual — **only when a real example forces it.** Each
addition ships as a runnable `.schalt` example and tests. Rung 1 was forced by the smallest
event worth drawing; the rungs below name what is expected to force the next ones.

## Files

- `schaltwerk.js` — the core (parser + token-game semantics), pure, UMD.
- `schaltwerk-render.js` — the event view (SVG); `layoutMix` is pure and tested.
- `index.html` — playground. `?model=<name>&editor=0&info=0` for embedding.
- `examples/*.schalt` — the regression corpus.
- `schaltwerk.test.js` — `node --test`.

## Rungs

1. **one event** (done, 2026-10-06) — a kinase phosphorylates a substrate. Three agents
   (`kinase`, `substrate : Y{-, P}`, `ATP : alpha{P}, beta{P}, gamma{P, -}`), one rule,
   a mix of 1 + 3 + 2. Forced into the language: agents with sites and enumerated states
   (the first listed is the default; a site that can be bare is a **group site**, and its
   non-bare states are the groups conservation is checked over); the rule syntax with the
   same agents in the same order on both sides; `mix` with counts; the computed catalyst,
   transfer, conservation check, and enabled set; the event view with a flying group disc.
   What it teaches: 1 × 3 × 2 = 6 enabled firings, then 2, then 0 — both tyrosines full,
   one ATP left, three phosphates throughout. ATP with a bare gamma site *is* ADP; the
   language does not rename it and you can read it off the card. (Rung 1 called the
   unchanged kinase a *catalyst*; rung 2 corrected the word to *context* — see below.)

2. **bonds** (done, 2026-10-06) — a site may hold a **bond**. Forced by the EPO receptor:
   each receptor chain carries a docked JAK2, two chains pair, and only then can one JAK2
   phosphorylate the *other* on Y1007 — "the JAK2 next to me" is a claim about bonds, and
   rung 1 could not say it. Added: the **link site** `rec[EpoR.jak]` (square brackets name
   the sites it may bind; declared from both ends, and the validator checks the
   reciprocity); **bond labels** in rules (`rec=1 … jak=1`: the same number is the same
   bond; `-` is bare); matching that **reaches through bonds**, so `transphos` is a
   pattern four bonds long; binding as a rule effect (both ends shown bare on the left);
   **deduplication** of firings by concrete effect (a symmetric `pair` is one event); the
   `->` line continuation; **context** replacing *catalyst*; link sites drawn as squares,
   bonds as arcs, a new bond growing along its arc. What it teaches: at the start the mix
   holds two kinases and ATP and *nothing can trans-phosphorylate* — adjacency is the gate.
   Dock, dock, pair, and four firings open (2 substrates × 2 ATP); then one; then none.
   What it leaves out on purpose: nothing waits for EPO, and the kinase has no brake.
   Example: `epo-receptor.schalt`.

3. **the brake and the gate** (done, 2026-10-06) — JAK2's JH2 pseudokinase as a plain
   state site `jh2{braked, open}` that the *kinase* JAK2 in `transphos` must have open;
   EPO as an agent with two faces that `bridge`s the paired receptors; `release` — a JAK2
   on a receptor that has EPO on it comes off the brake. The language needed **one word**:
   `epo=bound`, a left-side link constraint meaning bound-to-something, partner unnamed
   (without it, EPO's two faces force every rule to be written twice). Then the mutation,
   which forced nothing: residue 617 is a site, `res617{V, F}`, and `V617F` is a rule whose
   left side is one molecule — a kinase with F at 617 comes off its brake with nothing
   else present. In the healthy file every JAK2 is V and the rule never matches; the
   disease file is the same rulebook with one mix-line edit (F for V, EPO removed) and a
   test asserts the files differ in that line only. What it teaches: the healthy path is
   dock, pair, bridge, release, release, transphos — remove EPO and the assembled complex
   sits dead; the mutant has `V617F` enabled at step 0 and fires `transphos` with no
   hormone anywhere, which is the molecular end of "low EPO, high red-cell mass." The
   heterozygote (one V, one F) runs too: F phosphorylates V, V cannot return the favour.
   A flipped state pulses in the view. Examples: `jak2-brake.schalt`, `jak2-v617f.schalt`.

4. **downstream, and bond breaking** (done, 2026-10-06) — the "so what" of an active
   kinase. Five rules on top of rung 3's rulebook: `tail` (an active JAK2 phosphorylates
   Y343 on its receptor's tail), `recruit` (STAT5's SH2 domain docks where Y343 is P —
   the phosphate is an *address*), `activate` (the docked STAT5 is phosphorylated on
   Y694), `leave`, `dimerise` (two phosphorylated STAT5 pair; the pair is a transcription
   factor, which is where Strangschrift's `factor` picks up). What the example forced:
   **breaking a bond** — `leave` has the label on the left and both ends bare on the
   right, the validator insists both ends are let go, `fire` applies unbinds before
   binds, the view shrinks the arc away. What it teaches: the grammar of signalling is
   write-a-phosphate / read-it-with-an-SH2 / the reader is the next substrate; the healthy
   pathway is sixteen events and costs exactly five ATP, not one to spare; swap V→F and
   drop EPO and the STAT5 pair forms anyway. Stated simplifications: the SH2 grips the
   phosphotyrosine itself, but no site is both a state and a bond, so Y343 carries the P
   and `tail` is the grip, tied by the rule; the pair's reciprocal SH2–pY grips are one
   `dim` bond; only phosphorylated STAT5 leaves. The layout grew sub-columns so twelve
   cards fit. Example: `jak2-stat5.schalt`.

5. **the off switch, and the dual site** (done, 2026-10-06) — SHP-1, the phosphatase. The
   active JAK2 writes a second address on the tail (Y429); SHP-1 reads it with an SH2
   domain and docks; held next to the kinase it strips Y1007 — on its own chain (`off`)
   and on the chain paired with it (`off_across`) — and the phosphate goes to **water**,
   which is what inorganic phosphate is, so the census still balances. What the example
   forced: two gripped tyrosines on one tail would have needed the rung-4 workaround
   twice, so a site may now be **dual** — `Y343{-, P}[STAT5.sh2]`, a group that can be
   gripped. In a rule `Y343=P:1` is "P, gripped as 1", `Y343=P:-` "P, free", `:1` grip
   only. With it comes one **law, checked**: *no group, no grip*. A rule that strips a
   gripped site and keeps the grip, or grips a bare site, is refused; stripping a gripped
   phosphotyrosine means breaking the grip in the same rule (here SHP-1 strips only free
   ones — a bound phosphotyrosine is shielded, which is also true). Storage: a dual site's
   value is `"P"` or `"P@STAT5#1.sh2"`, read through `stateOf`/`linkOf`; states may not be
   all digits (those are labels). The view draws a gripped dual site as a disc in a square
   frame. What it teaches: the kinase that wrote the address is switched off by what
   docks at the address — negative feedback one molecule wide; the whole story, on to
   termination, is twenty-one events, six ATP, three waters, every phosphate accounted
   for; the STAT5 pair that formed remains as the record. Noted and not built: a receptor
   truncated before Y429 (primary familial polycythemia) has nowhere for SHP-1 to dock —
   a sequence fact that belongs to the Strangschrift join. Example: `jak2-off.schalt`.

6. **agents from sequence** (done, 2026-10-06) — the seam with Strangschrift, by text file.
   Strangschrift gained `residue` and `variant` (its rung 13: which residues matter is
   declared; that the letter is there is computed) and an exporter,
   `strangschrift-schalt.js`, that writes `agent` lines — a named S/T/Y becomes `{-, P}`,
   a missense variant `{ref, alt}`, a nonsense variant a second, shorter agent with the
   surviving sites. You paste the block. What that forced here: an **agent declared in
   parts** — a second `agent X : …` line adds sites, and a sequence state site plus a
   model-side grip on the same name merge into a dual site (the sequence says tyrosine;
   the model says who grips it). What it taught: rungs 4–5 named the receptor's sites
   Y343 and Y429 from the papers; those are the mouse receptor's mature-chain numbers.
   Against the human sequence the check says "residue 343 of EpoR is Q, not Y — the
   nearest Y are 368 and 309." The rung-6 files use Y368 and Y454. Second example:
   `pfcp.schalt`, primary familial polycythemia — EpoR W439X (ClinVar c.1316G>A) keeps
   Y368 and loses Y454, so SHP-1 sits in the mix with nothing to dock on and the signal
   is never turned off; the rules that would mention Y454 cannot be written. A test on
   each side regenerates the block and insists the files contain it verbatim. Examples:
   `jak2-sequence.schalt`, `pfcp.schalt`.

7. **factors, and the hand-off back** (done, 2026-10-06) — `factor STAT5pair = STAT5(Y694=P,
   dim=1) + STAT5(Y694=P, dim=1)` names a complex, DECLARED; how many of it the mix holds is
   COMPUTED by the matching rules use, each distinct set of molecules once (the symmetric
   pair is one). `schaltwerk-strang.js` replays a named run and prints Strangschrift
   `present STAT5pair = 1` — the run is named in the output, so the number is reproducible.
   Strangschrift (its rung 14) accepts `present`, and `present X = 0` marks every hit and
   wiring edge of X *absent*: the site is found, the promoter is open, and nobody holds the
   key. What it teaches: the starting mix exports 0; the healthy pathway exports 1; the
   PFCP receptor and the V617F kinase export 1 with no hormone anywhere. Phosphate to
   promoter, by two text files, each seam tested from both sides. The playground shows the
   live count and the exact text in a Factors pane. Examples: the `factor` lines in
   `jak2-sequence.schalt` and `pfcp.schalt`; Strangschrift's `examples/stat5-target.strang`.

8. **creation — the loop through the nucleus** (done, 2026-10-06) — the STAT5 pair is read
   at the SOCS1 gene and a SOCS1 protein appears; its SH2 domain grips JAK2's phosphorylated
   activation loop, and a kinase whose loop is held cannot write (`tail`, `activate`,
   `tail454` ask for `Y1007=P:-`). The signal makes the thing that stops it, with the delay
   of a protein having to be made. What it forced: a rule's right side may list **more
   agents than its left** — the extras are **created**, numbered on from the last of their
   kind (counters live in the state), with three laws checked at parse time: born
   **unbound**, born **bare** (no group from nothing — `-> … + ATP` is refused, `ATP(gamma=-)`
   is allowed), and the left's agents reappear first in order. Destruction is still refused
   with a message that says so. The symmetric pair as context is one firing; the pair is not
   consumed — a factor at a promoter is read, not spent, so `express` can fire again. Y1007
   became a dual site, completed from the generated block; SHP-1's `off` strips only a free
   loop, so a loop held by SOCS1 stays phosphorylated and silent — two off switches, one
   address. What `express` stands for and does not draw: transcription and translation,
   the next rung. The view pulses a frame out of the new card. Example: `jak2-loop.schalt`.

9. **destruction — turnover** (done, 2026-10-06) — SOCS1's SOCS box recruits a ubiquitin
   ligase and the kinase it holds goes to the proteasome. On the right of a rule, `-JAK2`
   in JAK2's position means it is gone. What it forced, and the law that came with it,
   **nothing leaves the census silently**: a destroyed agent takes no bonds with it (each
   link must be shown bare or named and broken in the same rule — `bound` is not enough,
   and a bare dual site implies ungripped), and its groups must go somewhere (the phosphate
   on Y1007 goes to water, as a digested phosphoprotein's phosphates do). Unstated, lost,
   and `bound`-only are each refused with a message naming the site. `fire` removes the
   instance after breaking its bonds; the view draws the firing on the state *before* it, so
   the phosphate is seen leaving and the card fading. What it teaches: express, silence,
   degrade, twice, and the receptors sit paired and bridged with bare `jak` sites — the
   signal destroyed the first molecule of its own story, and only `express` remains, each
   new SOCS1 born into a mix with nothing to hold. Six phosphates at the end, as at the
   start. Not claimed: that SOCS1 goes with its target (`-SOCS1` in the same rule would
   say so, and is accepted), ubiquitin and the proteasome as agents, and whether V617F
   escapes SOCS1 (it is reported to escape SOCS3). Example: `jak2-turnover.schalt`.

10a. **pools** (done, 2026-10-06) — the first step of the ladder toward transcription
   and no change to the language. Molecules of one kind, in one state,
   bound to nothing are interchangeable: six free ATP are a pool of six, not six choices.
   The core names the pools (`pools`), and `enabledPooled` folds firings that differ only
   in *which* interchangeable molecule they use into one entry with the number of ways it
   can happen — the kinase example's 1 × 3 × 2 reads "kinase#1 + ATP (any of 3) + substrate
   (any of 2) ×6". A bound molecule is never pooled, so no choice that matters is hidden;
   the random step still samples concrete matchings and the trace names the molecule used.
   The view draws a pool as a short stack with a count: the turnover mix is seven cards,
   not nineteen. Forced by what comes next — a toy gene needs ~30 nucleotides and 60
   waters — and useful at once. A pool is also what a Strombild stock will be.

### Rung 10s — the switch (2026-10-22)

**Forced by the Glossary's `stuck-at fault`.** A signalling switch is five answers: what
holds it off, what turns it on, what turns it off, what it does while on, and which of
those the fault broke. The rules already said all of it, scattered; nothing named the
roles, so the hand-wave ("mutated, therefore activated") had nowhere to be refused.

```
switch brake : holds JAK2.jh2=braked, on release, off off, does transphos, fault V617F breaks holds
```

- **Declared:** the roles. **Computed:** that each named rule can play its role — `on`
  moves the held site off its state; `does` asks, on its left side, for the site to have
  moved (otherwise the hold gates nothing); `off` either puts the site back or undoes a
  change `does` made; the fault moves the held site with *fewer agents than `on` needs* —
  that is what bypassing the trigger means, and it is why `fault release breaks holds` is
  refused. A role left out is a hole and is listed, never silently filled.
- `switchReport(model, state)` reads the switch against a state: how many molecules are
  held, and whether the fault **can fire now**. That is the one computed fact separating
  `jak2-brake` from `jak2-v617f`: same rulebook, same switch line, and only the disease
  file has `V617F` enabled at step 0.
- The view: a *Switch* pane with the five rows (holes in red), a role badge on each rule in
  the enabled list and the rule read-out, and a dashed ring on the held site of every
  molecule — ink while held, vermilion once it has let go.
- **Not in the language:** `breaks on` / `breaks off`. The next fault shape expected to
  force it is `pfcp`, where nothing is stuck — the off-input is missing, because the
  residue the phosphatase docks on is not in the receptor. That is a cut wire, not a
  stuck switch, and the glossary says why they differ.

## Next gaps each rung is expected to expose

- **a group modified rather than moved** (found 2026-11-24 by `methylation`) — conservation
  is keyed on the group's *label*, so a rule that turns a methyl into a hydroxymethyl reads
  as one group lost and another made from nothing, and is refused. That refusal is correct
  for a transfer language and wrong for chemistry: TET enzymes oxidise 5mC in place and the
  carbon never leaves until the base does. The honest options are a group with internal
  states (a label plus a modification, conserved on the label) or a standing refusal. **The
  example takes the refusal and documents it**, because the alternative route — destroy the
  base, send the group to water, build a bare one — is already expressible and is what the
  cell does.
- **a mark that survives replication** (same example) — DNA methylation is worth a word only
  because it is copied to the new strand, and there is no replication here, no base pairing
  (`transcription` declares the four `read_` rules and a test checks them against
  Strangschrift), and no second strand to copy to. Maintenance methylation is the smallest
  real example that would force all three, and it is the first thing on this list that
  **Strangschrift and Schaltwerk would have to agree about** rather than hand off.
- **the codon under the residue** — `V617F` is declared at the protein level; the DNA
  fact is c.1849G>T, GTC → TTC. Strangschrift's roadmap `diff`/`apply` would let the
  variant be computed from the gene rather than declared on the protein.
- **synthesis of the kinase** — the receptor is left without a JAK2; the JAK2 gene would
  make one. A creation rule already says it; what is missing is the honest source (a gene
  agent being read), which is the next item.
- **transcription and translation as events** — what `express` abbreviates: a polymerase
  stepping along the SOCS1 gene adding the complementary base, a ribosome stepping along
  the message. The strand is Strangschrift's; the step is this tool's. An agent would carry
  a position on a sequence, the biggest change to the formalism yet.
- **the residue from the sequence** — `res617{V, F}` is declared by hand. Strangschrift
  knows JAK2's sequence and the codon; the honest join is a text export in which a site's
  state is read off a strand (`c.1849G>T` → F at 617), not retyped.
- **the mutation as a rule edit** — V617F deletes the braked state. The honest way to say
  "constitutively active" is a one-line diff between two models; the tool should be able to
  show two mixes side by side. Expected to force nothing in the core and something in the UI.
- **creation and destruction** — synthesis and degradation break the same-agents-both-sides
  law on purpose. Deferred until an example needs it; when it comes, conservation has to be
  restated per group across a boundary (a Strombild `external`).
- **position along a strand** — transcription: a polymerase agent at position *i* of a DNA
  agent, adding the complementary nucleotide and advancing. The strand is Strangschrift's;
  the event is Schaltwerk's. The biggest step, because an agent then carries a sequence.
- **export to Strombild** — a long run's counts are stocks; a rule with an opt-in rate is a
  flow. Text file as the whole interface, as Strangschrift → Sperrwerk.

## Language reference (rungs 1–10s)

```
agent <Name>                               # an agent with no sites
agent <Name> : <site>{<s1>, <s2>, …}, …    # a STATE site with its allowed states. The FIRST is the
                                           #   default. A site listing `-` can be bare; its other
                                           #   states are GROUPS (conserved). A one-state site is
                                           #   a constant (ATP's alpha{P}).
agent <Name> : <site>[<Agent>.<site>, …]   # a LINK site (rung 2): the sites it may bind. Declared
                                           #   from BOTH ends. Bare (`-`) by default; holds one bond.
agent <Name> : <more sites>                # rung 6: an agent may be declared in PARTS; a later line adds
                                           #   sites, and a state site + a grip on the same name = dual.
agent <Name> : <site>{-, P}[<Agent>.<site>] # a DUAL site (rung 5): a group that can be gripped. Must
                                           #   list `-`. In a pattern: `P` (state), `P:1` (state and
                                           #   grip), `P:-` (free), `:1` (grip only). Law, checked:
                                           #   no group, no grip.
rule <name> : <pat> + <pat> … -> <pat> + <pat> …
                                           # DECLARED. <pat> is `Agent` or `Agent(site=v, …)`: a state
                                           #   site takes a state; a link site takes `-` (bare), a
                                           #   bond LABEL — the same number on two link sites is one
                                           #   bond — or `bound` (bound to something, partner unnamed;
                                           #   a constraint only, rung 3). On the left a label REQUIRES
                                           #   the bond (the match reaches through it); on the right it
                                           #   MAKES it (both ends shown `-` on the left) — or, with a
                                           #   label on the left and `-` on the right at BOTH ends, BREAKS
                                           #   it (rung 4). Agents on the right BEYOND the left's are
                                           #   CREATED (rung 8): born unbound and bare. `-Name` in a
                                           #   left agent's position DESTROYS it (rung 9): its bonds shown
                                           #   bare or broken, its groups moved. Same agents, same order,
                                           #   both sides. A site set on the right must be constrained
                                           #   on the left. COMPUTED from it: transfers, sets, binds,
                                           #   context, conservation.
  -> <pat> + …                             # a line starting with -> continues the rule above
factor <Name> = <pat> + <pat> …            # rung 7: a named complex, DECLARED; its count in a state is
                                           #   COMPUTED (distinct sets). Exported as `present` for Strangschrift.
mix : <pat> [* n], <pat> [* n], …          # the starting population (one per model). Unmentioned
                                           #   sites take their default; the mix starts unbound.
                                           #   Instances are numbered per agent: ATP#1, ATP#2, …
# …                                        # comment to end of line
```

The game: `enabled` lists every injective matching of a rule's left side onto the mix
(bonds included), deduplicated by concrete effect; firing one rewrites those instances'
states and bonds per the right side and appends to the trace (rule, instances, events, and
*how* it was chosen). `switch <name> : holds A.s=state, on <rule>, off <rule>, does <rule>, fault <rule> breaks holds`
declares a switch's five roles; the core checks each rule can play its role and lists the
roles left out as holes (rung 10s). Not in the language yet: moving a bond in one step;
`breaks on` / `breaks off`. Names are case-sensitive. Errors are per-line; a bad line never sinks the good ones.

## Design language

Engineering-paper theme shared with the family: paper `#f7f2e6`, ink `#22304a`, Fraunces
italic headings, IBM Plex Mono. A card is one molecule. Sites sit along its bottom edge: a
vermilion disc is a group, a teal disc a plain state, a dashed ring a bare state site; a
square is a link site, filled when bound, dashed when bare; a disc in a square frame is a
gripped dual site. A bond is an ink arc between its two sites. A firing flies a disc from site to site, grows a bond along its arc, shrinks
a broken one away, or pulses a ring out of a flipped state; the participants glow gold
while it happens.
