# Schaltwerk

**A runnable language for molecular events.** Molecules are agents with sites; a site has
a state or holds a bond; a rule says what happens when they meet, and who must be bound to
whom for it to happen. Write the rule, and the tool shows the
act — a phosphate leaving ATP and landing on a tyrosine — one event at a time, on a
population of individual molecules, with no rates and no guessing.

*Schalten* (to switch) + *Werk* (works): the switching works.

```
agent kinase
agent substrate : Y{-, P}
agent ATP : alpha{P}, beta{P}, gamma{P, -}

rule phosphorylate : kinase + ATP(gamma=P) + substrate(Y=-) -> kinase + ATP(gamma=-) + substrate(Y=P)

mix : kinase * 1, ATP * 3, substrate * 2
```

Open `index.html`, and the mix is drawn: one kinase, three ATP, two substrates, each a card
with its sites along the edge. Six firings are enabled. Pick one, or press *step*, and the
phosphate disc flies from ATP's gamma site to the substrate's tyrosine. Two firings later
nothing can fire: both tyrosines are full, one ATP is left, and the phosphate count has
been three the whole time.

## What makes it different

- **The rule is declared; what follows is computed.** You state the mechanism. The tool
  derives, exactly, which firings are enabled, that the kinase is context (needed,
  unchanged), that a P *moves* from `ATP.gamma` to `substrate.Y`, and that groups are
  conserved — delete `ATP(gamma=P)` from the left side and the validator refuses to make a
  phosphate from nothing.
- **Adjacency is a pattern.** A site can hold a bond, and a rule's left side can require
  one, so the match reaches across molecules. In the EPO receptor example a JAK2 can
  phosphorylate only the JAK2 docked on the receptor its own receptor is paired with — a
  pattern four bonds long — and until the complex is assembled, nothing can fire.
- **The phosphate is an address.** Downstream of the kinase, STAT5 docks on the
  phosphorylated receptor tail by its SH2 domain, is phosphorylated, lets go, and pairs.
  Write a phosphate, read it, and the reader is the next substrate: the grammar of
  signalling in five rules. The healthy pathway runs in sixteen events and costs exactly
  five ATP.
- **Off is a rule too, and it balances.** SHP-1 docks on the phosphorylated tail and strips
  the kinase's activating phosphate — to water, which is what inorganic phosphate is, so
  the phosphate count never changes. A phosphotyrosine with an SH2 on it is one site that
  is both a group and a grip, and the language checks the law that comes with that: no
  group, no grip.
- **The sites come from the sequence.** [Strangschrift](https://github.com/fndtnio/Strangschrift) exports the
  agents' sites from the real UniProt sequences, each residue checked letter for letter,
  and the model completes them with who grips what. The check caught a real error: the
  receptor tyrosines the papers call Y343 and Y429 are mouse numbers; in the human protein
  they are Y368 and Y454.
- **And back to the gene.** Name the complex that is the transcription factor and the tool
  counts it; a one-line export tells Strangschrift the factor is present, where its motif
  and the promoter it finds are declared. Phosphate to promoter, by two text files.
- **The signal makes what stops it.** The STAT5 pair is read at a gene and SOCS1 appears, a
  new molecule from a rule whose right side is longer than its left, born bare and unbound.
  It comes back and holds the kinase's activation loop, and a held kinase cannot write.
- **Nothing leaves the census silently.** When SOCS1 sends the kinase it holds to the
  proteasome, the rule says `-JAK2` and the validator insists its bonds are broken and the
  phosphate on its loop is sent to water. Six phosphates at the start, six at the end.
- **A mutation is a rule, not a flag.** JAK2 V617F, the mutation behind polycythemia vera,
  is one rule whose left side is a single molecule: a kinase with F at residue 617 comes
  off its brake with nothing else present. The healthy model and the disease model are the
  same file with one line changed in the mix, and a test insists on it. Run the disease
  file and the kinases fire with no hormone anywhere.
- **A switch is five questions, and the fault is an answer to the last one.** `switch brake :
  holds JAK2.jh2=braked, on release, off off, does transphos, fault V617F breaks holds`
  names what holds the kinase off, what moves it, what undoes it, what it does meanwhile,
  and which rule is the fault. The tool checks each rule can play its role — the fault has
  to move the held site with *less* than the trigger needs — lists any role left out as a
  hole, and says whether the fault can fire in the mix as it stands. Same rulebook in the
  healthy and the disease file; only one has the fault enabled at step 0.
- **No rates.** A rate per rule is a guess per rule. A rule is enabled or it is not. Which
  firing fires is your choice; *step* picks at random and the trace says so.
- **The picture is the event.** Not a concentration curve, not a pathway arrow: one group,
  moving from one molecule to another.
- **Text-canonical.** The source is the model; the drawing is a view of it.

## Where it sits

Part of a small family of languages that render biology as engineering.
[Strangschrift](https://github.com/fndtnio/Strangschrift) says what a molecule *is* (a sequence).
[Strombild](https://github.com/fndtnio/Strombild) says *how much* accumulates over time. Schaltwerk is the level
between: what one molecule *does to another*. The three compose by text, never by import.

## Running

No build, no dependencies.

```bash
./serve.sh            # http://localhost:8000 (the examples menu needs http://, not file://)
node --test           # the test suite
```

Embed a model: `index.html?model=kinase&editor=0`.

## Status

Rung 10s (one event; bonds; the brake, the gate and the mutation; downstream to STAT5 with
bond breaking; the off switch with dual sites; agents from sequence; factors exported back;
creation and destruction — the loop through the nucleus and its end; pools; strands and the cursor; the switch as five answers). See
`schaltwerk.md` for the language reference and the rung history. Next on the ladder:
transcription and translation as events along a Strangschrift strand.

## License

MIT.
