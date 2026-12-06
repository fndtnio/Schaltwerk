# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Schaltwerk is a **runnable language for molecular events**. Molecules are *agents* with
*sites*; a site has a *state*, holds a *bond*, or (a dual site) both — a group that can
be gripped; a *rule* says what happens when agents in
given states, bound a given way, meet (a phosphate moves from ATP to a tyrosine; a kinase
docks on a receptor). The tool runs the rules as a **token game** on a population of
individual molecules and **draws each firing as the act it is** — a group leaving one site
and landing on another, a bond forming between two.

It is the middle level of the Hamburg family. [Strangschrift](https://github.com/fndtnio/Strangschrift) says what a
molecule *is* (a sequence). [Strombild](https://github.com/fndtnio/Strombild) says *how much* of something
accumulates over time. Neither says what one molecule does to another; that is this tool's
level. The formalism is rule-based modelling (Kappa, BioNetGen). What is new is the register
discipline and the picture of the individual event.

No build system, no dependencies. HTML opens directly in a browser; the core runs in both
browser and Node off one source.

## Commands

```bash
node --test               # the full suite (Node's built-in runner, zero deps)
node --test --test-name-pattern "conserved"
./serve.sh [port]         # static server (default :8000) — the examples dropdown needs http://
```

## The two registers (the load-bearing idea, shared with the family)

- **DECLARED** — every rule. The language cannot derive mechanism; you state which agents
  meet, which site changes, and what it becomes. The tool draws the claim, badged.
- **COMPUTED** — what follows from the declared rules, exactly and self-falsifiably: which
  firings are **enabled** in a mix (the matching, which reaches *through bonds*), which
  agents are **context** (needed by the rule, unchanged by it — a catalyst, a scaffold, a
  receptor; the language cannot tell these apart and does not pretend to), which **group
  moves where** (a transfer, drawn as motion), that **groups are conserved** (a phosphate
  from nothing is a validation error), and the state after a firing. Two matchings that
  make the same concrete changes are one event (a symmetric pair is listed once).

**No rates.** A rate per rule would be a guess per rule. A rule is enabled or it is not. Which
enabled firing fires is a *choice*, so it is externalised: the UI lists them and the user
picks, or asks for a random one and the trace records that it was random. Rates, if ever,
are an explicit opt-in in a later rung — never a default.

Related law: **externalize choices, internalize facts.** Conservation is a fact and lives in
the core. Which firing fires is a choice and lives in the user's hand.

## Architecture

- `schaltwerk.js` — the **core**: `parseModel(src)` → `{agents, rules, mix, errors}`;
  `initialState(model)`; `enabled(model, state)` → every injective matching (bonds
  included, deduplicated by concrete effect); `fire(model, state, firing, how)` →
  `{state, events}` (pure — the old state is untouched; refuses a firing that is not
  enabled; applies unbinds before binds, then creates, then removes destroyed instances —
  ids come from per-agent counters carried in the state and are never reused);
  `groupCensus`; `bonds`; `factors` (rung 7); `poolKey`/`pools`/`enabledPooled` (rung 10a);
  `cursorOf`/`heldStrands` (rung 10b); `switchReport` (rung 10s — a `switch` line declares
  the five roles of a signalling switch, the parser checks each rule can play its role, the
  report says how many molecules are held and whether the fault can fire now). A bond is stored at both ends as the string
  `"<id>.<site>"`. Per-line errors; a bad line never sinks the good ones; a line starting
  with `->` continues the rule above. UMD: `window.Schaltwerk` / `require()`.
- `schaltwerk-render.js` — the **event view** (SVG). `layoutMix` is pure and Node-tested
  (one column per agent type, sub-columns when a type does not fit the height, the row
  scaled to the frame; interchangeable molecules folded into one pool card with `members`
  and `count`; sites along each card's bottom edge — a disc for a state site, a square for a
  link site — and an arc per bond). `createView({svg})` gives
  `render(model, state)` and `animate(model, nextState, events, done)`, which flies a group
  disc from its old site to its new one, grows a new bond along its arc, shrinks a broken
  one away, pulses a flipped state or a newborn card, and (given the previous state as a
  fifth argument) fades a destroyed card out of the picture it was in. The renderer never
  re-derives a rule.
- `index.html` — the playground: editor, validator, the mix, the list of enabled firings,
  the trace, and the rule read-out with its declared/computed badges. Takes
  `?model=<name>` (resolved against `examples/`), `&editor=0`, `&info=0` for embedding.
- `examples/*.schalt` — the regression corpus, one rung each. 1 `kinase`; 2 `epo-receptor`;
  3 `jak2-brake` and `jak2-v617f` (same file, one mix-line edit — a test enforces it);
  4 `jak2-stat5`; 5 `jak2-off`; 6 `jak2-sequence` and `pfcp` (agent blocks **generated** by
  Strangschrift's `strangschrift-schalt.js examples/jak2-sites.strang` and pasted — tests on
  both sides regenerate the block; regenerate, never hand-edit); 7 the `factor` lines in those
  two; 8 `jak2-loop` (SOCS1 made, silences the kinase); 9 `jak2-turnover` (the held kinase
  destroyed, its phosphate to water); 10b `transcription` (a polymerase on the template
  Strangschrift exported from `stat5-target.strang`; the transcript is checked against
  `transcribe`). **Not a rung:** `methylation` — rung 1's transfer with a non-phosphate
  group (the first in the corpus, so the conservation law is finally tested rather than
  restated), carrying the two refusals it exposed: a group cannot be modified in place, and
  there is no replication to carry a mark across.
  Rungs 4–5 use the papers' mouse-numbered Y343/Y429; rung 6 corrected them to
  the human Y368/Y454 — the sequence check found the error.
- `schaltwerk.test.js` — `node --test`. Covers the parser, the computed checks, the game,
  the pure layout, and that every example parses clean.

## Strangschrift export (`schaltwerk-strang.js`) — the hand-off back

`factor <Name> = <pattern> + …` names a complex (the STAT5 pair); `S.factors(model, state)`
counts it (distinct sets of molecules). `node schaltwerk-strang.js <model> rule,rule,…` replays
a run deterministically and prints Strangschrift `present <Name> = <n>` lines; the block is
pasted into a `.strang` (Strangschrift's `examples/stat5-target.strang`), where the factor's
motif and the promoter it finds are declared. Tests on both sides regenerate the block and
assert it is still there verbatim. Neither tool imports the other.

## Working rules for this repo

- **Add a feature only when a real example forces it.** Never speculatively. Each addition
  ships as a runnable `.schalt` example *and* tests.
- **A film that cannot be drawn honestly is a real example**, and as of 2026-11-10 it is
  the main source of them. [Laufbild](https://github.com/fndtnio/Laufbild) is the family's test bench: trying to
  teach a mechanism to a person is the hardest test this language gets, and the gaps it
  finds come back here as rungs. Two already exist, both from the brake film. **No file
  re-brakes a kinase** — the rulebook can open a brake and cannot close one, which is the
  README's own fifth prohibition (*no clean erase*) catching the rulebook out. And
  `jh2{braked, open}` is a **flag where the mechanism is a geometry**: a film drawing the
  brake as a wedge held against an arm is drawing something this language cannot say, so
  the register discipline makes it dashed and the gap stays visible.
  **Read a film's closing card as a backlog.** It lists everything the film drew that no
  model says, already split into items that are missing detail (rungs here) and items
  that are missing a dimension (language changes here, or honest refusals).
- **The pattern-declaration rung is the one the films have earned and it is not built.**
  A rule should be able to declare the pattern it implements, so the checker tests it
  rather than taking it on trust — e.g. a *Griffwechsel* rule moves a bond from one
  partner to another, creates nothing, destroys nothing, and takes no input but
  adjacency. This is the natural successor to rung 10s's `switch`, which already declares
  five roles and checks them, and it is what turns *"where else does this happen"* into a
  grep instead of a memory. The chain and its candidate instances (CaMKII, Src; IkB as
  the contrast case, a brake destroyed rather than traded) are in
  [`films/polycythaemia-vera.script.md`](https://github.com/fndtnio/Laufbild/blob/main/films/polycythaemia-vera.script.md)
  in Laufbild, under its notes-for-the-review section.
- **Extend `schaltwerk.test.js` whenever you touch the core.**
- Keep semantics in the core only; the renderer is a pure view over the parsed model and
  the state.
- Never draw a DECLARED thing as though it were COMPUTED, or vice versa. The badge is the
  point.
- **Never add a rate, a probability, or a default choice of firing to make a demo look
  alive.** The game is honest because it only claims enabled-or-not.
- Rules change **states, make and break bonds, create and destroy agents**: the left side's
  agents reappear on the right in the same order (`-Name` in a position = destroyed),
  created agents follow them. **Nothing enters or leaves the census silently:** an agent is
  born unbound and bare; a destroyed agent's bonds must be shown bare or broken in the rule
  and its groups moved to a site that stays. The validator refuses anything else. A bond is
  not moved in one step; `schaltwerk.md` names what is expected to force it.
- **An agent may be declared in parts.** A second `agent X : …` line adds sites; a state
  site plus a later grip on the same name becomes a dual site. This exists so a generated
  sequence block can be completed by the model without editing it.
- **Strands and cursors (rung 10b).** A `strand` is an agent with a sequence and no sites; a
  `cursor` site (`on<Gene>`) holds a position on one, stored as `"<id>^<pos>"` (read through
  `cursorOf`, never by string surgery). Left-side cursor values *ask* (`-`, `end`, a letter);
  right-side values *act* (`@1`, `+1`, `+A`, `-`), and each act needs its question on the
  left. A strand with letters is never created (only an empty strand type is, and written);
  a strand is not destroyed yet. **The language knows no base pairing** — the four `read_`
  rules declare it, and a test checks the result against Strangschrift's `transcribe`. Keep
  it that way: chemistry lives in Strangschrift.
- **Pools are a view, not a semantics.** `pools`/`enabledPooled` fold molecules nothing tells
  apart (same agent, same states, no bonds). `enabled` and `fire` are unchanged and concrete;
  the random step samples concrete firings; the trace names the molecule used. Never let a
  pooled entry hide a choice that matters (a bound molecule is never pooled).
- **A factor is a declared complex and a computed count.** Never let the count depend on
  anything but the state (no rates, no sampling); the export names the run that produced it.
- **A dual site obeys one law, checked at parse time: no group, no grip.** A rule may not
  leave a dual site bare and bound, nor bind one that is bare. Stripping a gripped
  phosphotyrosine means breaking the grip in the same rule. Do not relax this to make a
  rule shorter.
- A bond is declared from **both ends** (`JAK2 : rec[EpoR.jak]` *and* `EpoR : jak[JAK2.rec]`)
  and the validator insists. The mix starts unbound; bonds are made by rules. `site=bound`
  (rung 3) is a left-side constraint meaning bound-to-something; it is never an effect.
- **A switch is five declared roles and four computed checks.** `holds` is a state; `on`
  must move it, `does` must ask for it moved, `off` must undo `does` or re-hold, the fault
  must move it with fewer agents than `on`. A role left out is a hole in the pane, never
  filled by default. Only `breaks holds` exists; `pfcp` (a missing off-input) is what should
  force the next kind.
- **A mutation is written as a rule, not as a flag.** V617F is `res617{V, F}` on the agent
  plus one rule whose left side is a single molecule. The healthy and the disease model are
  the same file with one mix-line edit — keep it that way; a test enforces it.

## Deep reference

- `schaltwerk.md` — the language reference and the rung-by-rung history of *why each
  feature exists*, with the "next gaps". Read it before extending the language.
- `README.md` — the public-facing overview.

## Design language

Engineering-paper theme shared with the family: paper `#f7f2e6`, ink `#22304a`, Fraunces
(italic headings) + IBM Plex Mono. A **group** on a site is a vermilion disc; a plain state is
teal; a bare site is a dashed empty ring. A card is one molecule; its sites sit on its bottom
edge: a disc for a state site, a square for a link site (filled when bound), a disc wearing a square frame for a gripped
dual site, a diamond for a cursor site (filled when it holds a position). A strand is a row of
letter tiles in the family's base colours (A teal, C water, G gold, T vermilion, U violet)
with a dashed open slot at the end, windowed around its cursor; a dotted connector runs from
the cursor's diamond to the tile under it. A bond is an ink arc between the two sites it joins. Highlighted (gold) cards are the participants of
the firing in flight; a forming bond grows gold along its arc, then settles to ink; a plain
state that flips pulses a gold ring.
