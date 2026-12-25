# Pet guide

Pet is a deterministic virtual-pet project built with WDOS Lisp and Expert.
It provides M0's owned observation/inference/query adapter and M1's seeded model,
pure physiology and ephemeral editable domains, and the M2 headless simulation.
The console laboratory remains separate. Survival requires a separate gate.

1. [Getting started](01-getting-started.md) — run a finite reasoning cycle.
2. [Cognition and ownership](02-cognition.md) — understand observations, goals,
   tick receipts, cleanup and the public Lisp API.
3. [Validation and limits](03-validation.md) — reproduce the headless checks and
    distinguish tested behavior from future work.
4. [Model, physiology and instances](04-model-and-instances.md) — seeded integer
   state, controlled tick effects and editable per-pet domain copies.

5. [M2 simulation](05-simulation.md) — public lifecycle, receipts, failure handling and survival checks.

Lisp examples run inside WDOS. Shell commands run on your computer from the
`wdos-nlp` repository root. `/home` and `/tmp` in Lisp examples are **virtual
WDOS paths**, not the host filesystem.

The [runtime overview](../../pet/README.md) is the short entry point.
The [roadmap](../../pet/ROADMAP.md) links to the GitHub milestone tasks and findings;
this guide describes the implemented behavior rather than a second task list.
See the [Expert manual](../expert/README.md) for the underlying reasoning system.
