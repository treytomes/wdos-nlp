# Phase 5 — bounded text reports and explicit application

Implemented 2026-12-16. Optional runtime is `app/`; no source, wdos runtime,
compiler, frozen family files or historical Pharo captures were changed.

## Entries and ownership

`require "nlp/expert/init.lisp"` remains quiet and **backward-only**. Executing
the exact `init.lisp` via `run-file` (file or directory) explicitly imports and
starts `app/init.lisp`. Requiring the app is also quiet and does not import
forward inference, load a domain, read input, save or run a loop. There is no
implicit procedure named main. Nothing installs in personal home initialization.

With the repository mounted at virtual `/home`:

```lisp
(run-file "/home/nlp/expert") ; explicit application, EOF or /quit exits
```

Inside the application, enter **data commands**, not Lisp forms:

```text
/load /home/nlp/expert/domains/family
/date 2026-12-16
/summary
/query is-uncle-of(?x,tim)
/explain is-uncle-of(?x,tim)
/run-inference
/summary
/save /tmp/my-new-family
/quit
```

The calendar is explicit, not today or wdos monotonic time. Default is `#f`,
so calendar-dependent goals need `/date`. Do proofs **before** full family
forward closure in this walkthrough; G2's later exact full-rule110-pair evidence
is separate in `g2-optimization.md`. Assertions, queries and loads never fire
inference. `/run-inference` is the sole inference command and imports forward
only when selected. It does not make later backward searches fact-only.

There is **one global KB per VM**, not independent application sessions.
Repeated app entry uses the same KB; domain loading replaces it explicitly.
Legacy resets retain their existing metadata behavior; the app adds no reset
command or stronger rollback guarantee.

## Small command surface

`/help`, `/quit`, `/facts`, `/rules`, `/summary`, `/assert FACT`,
`/retract FACT`, `/query GOAL`, `/explain GOAL`, `/missing GOAL`, `/ask`,
`/date YYYY-MM-DD`, `/run-inference`, `/load DIRECTORY`, `/save NEW-DIRECTORY`.
Also `/load-facts`, `/load-rules`, `/load-schema`, `/save-facts`, `/save-rules`,
`/save-schema`, each with one explicit path. Optional enclosing double quotes
permit paths with spaces; there is no escape convention or path completion.

Fact/goal text uses the existing bounded `.kb` readers and schema checks.
Component replacement uses the existing three-document prevalidation.
`/retract` accepts a ground unannotated triple and removes **all its authored
claims**; it is not a claim-specific temporal editor. It also removes sidecars,
so reassertion cannot revive a former annotation. Unique correction, undo,
rule-entry commands, providers, diagrams and notebooks remain Phase 8+.
Unknown/malformed commands return to the loop. Text is never evaluated as Lisp.

Save is explicit, new-output-only and refuses existing output. Component direct
writes can leave partial output. Fresh three-file saves are neither atomic nor
durable publication; existing Phase 4 cleanup/metadata refusals remain authoritative.
Errors say that state/output may be partial, not that a transaction rolled back.
There is no automatic overwrite, save, inference or network.

## Pure reports and one reader

`app/reports.lisp` constructs strings from **supplied data**:
`expert-report-facts`, `expert-report-rules`, `expert-report-solutions`,
`expert-report-missing`, `expert-report-proofs`, `expert-report-summary`.
`expert-write-report report port` is separate output. Construction never queries
or changes the KB. Fact reports retain the triple/at/CF/source claim representation;
rule reports retain head/body/CF/salience. Solution presentation selects original
question variables and labels CF, rather than exposing fresh internal bindings.
Proof trees are ASCII indented datum trees, not the Pharo renderer.
The application normalizes supplied proof variable origins with
`expert-plain-term` before the pure renderer; fresh internal names do not become
user-facing question bindings.

List reports: 128 rows, 256 characters per cell. Cell traversal: 64 pairs,
depth 24; long scalar text is truncated. Proofs: 512 visited nodes, depth 24,
256 characters per node. Ellipses and `[report truncated]` are deliberate
presentation bounds, **not** lossless exports. Writers remain the lossless
metadata-aware export surface. Output adapter refuses >160000 characters.
Selected proof construction receives the already obtained solutions, including
an empty selection: no redundant top-level query or state advancement.

`expert-app-run input output [as-of]` uses one caller-owned line stream.
`expert-app-ask! input output retries` uses that **same** bounded reader,
accepting a complete schema-checked fact. It is not Phase 8 guided missing-fact
collection. Blank, `/cancel` or EOF stops asking. Retry count is 1..8 (app 3).
No reader takes raw/general input or opens competing terminal ports.

At most 128 commands per invocation, 4096 retained scalar characters per line.
Oversize input is consumed through newline, at most 65536 characters, then the
next command can recover. Hitting the drain limit stops the application rather
than scanning an infinite stream or interpreting its suffix. EOF exits without
a debugger; injected ports stay open for their caller, file scopes close normally.
Physical Ctrl+C remains wdos debugger/abort semantics, not a swallowed `/cancel`.
Inference uses unchanged production VM/library budgets; command bounds are not
a hostile-VM sandbox or interactive performance promise.

## Examples and optional console

`examples/family.lisp` is the primary **frozen .kb** walkthrough: explicit load,
fixed-date query, selected proofs and summary. Execute
`examples/family-forward.lisp` as a **second explicit datum** for full forward
inference on that existing KB (no implicit load). Combining both steps in one
reference datum hit its existing time budget on a final rerun, despite earlier
passes; factoring the walkthrough does not widen budgets or trim frozen rules.
It does not rerun backward/proof searches over the full closure. `medical.lisp`
is synthetic, educational, **not diagnosis/treatment/advice**. `cf.lisp`,
`temporal.lisp`, `persistence.lisp` use finite data, numeric/calendar/clock values
and fresh `/tmp` output; no Pharo logger/datetime objects. Repeated persistence
destination refuses. `backward-family.lisp` remains legacy regression support.
All imports are quiet; only top-level `main-module?` guards execute examples.

`app/console.lisp` is separately optional. `expert-console-report! report`
draws at most 80 columns and 25 rows using actual `console-size`,
`console-write-at!`, `console-flush` and `with-console-state`. Non-ASCII and
control characters become `?`; decoration is plain ASCII. Zero surfaces do
nothing; narrow widths wrap boundedly. It restores style/caret, does not clear
the caller's screen, acquire input or retain opaque handles. It does not restore
drawn cells and is not a screen-owning UI. Capability refusal propagates on CLI;
plain reports do not attempt console APIs. No `/home/ui`, ANSI or Pharo renderer.

## Evidence and host separation

From the lisp-wdos root (`WDOS_ROOT` defaults to adjacent `../wdos`):

```sh
node dev/nlp/expert/run-phase5.mjs
node dev/nlp/expert/check-phase5-cli.mjs
node dev/nlp/expert/check-phase5-console.mjs
node dev/nlp/expert/run-phase4.mjs
node dev/nlp/expert/run-phase3.mjs
node dev/nlp/expert/run-phase2b.mjs
node dev/nlp/expert/run-phase2.mjs
node dev/nlp/expert/run-phase1.mjs
node dev/nlp/expert/review-inventory.mjs
```

Phase 5 actual reference/compiled suites: **101/101 each** (pure/app/file ports57,
quiet/directory entry12, guarded finite examples12, primary family10,
separate explicit family-forward10).
Fresh Machine transcript VMs, positive exact summaries/PASS counts, no warnings
or runtime errors, 90s/1MiB child bounds, unchanged upstream execution budgets.
Unknown/missing/duplicate selectors refuse; no-match is never an empty pass.

The separate **actual compiled CLI** checks 14 exact stdout/stderr/status
captures: quit, EOF, repeat, malformed recovery/no evaluation, oversize recovery,
asking/EOF, read-only refusal, fresh-domain/component load/save/existing refusal,
missing report, quiet library/app import, console refusal and guarded temporal
execution. It calls direct `node WDOS_ROOT/bin/wdos.mjs`, not npm. A disposable
native root holds the **whole package** under `/home/nlp/expert` and an entry
wrapper: mounting an example's parent alone would omit sibling dependencies.
All saves are fresh VM `/tmp`; never `--writable-home` on a personal checkout.
Each run records stdout/stderr and a status inventory in the printed fresh
`/tmp/opencode/expert-phase5-cli-*` directory.

The separate console fixture uses **real TextDisplay, Machine kernels, keyboard
owner and production terminal controls**, **16/16 per evaluator**, with normal
interactive console configuration in fresh memory VFSs: 1/8/80-column
layout, exact cells/control-character replacement, style/caret restoration,
line-owner restoration, and 80-column actual application summary/ask/cancel/quit.
At one column it verifies drawing/state but does **not** certify prompt input.
These synthetic checks do not certify physical browser/Tauri, CP437 Unicode
ingress, OS keys, editor, native storage or interrupted-process cleanup.
See [the unexecuted human card](phase-5-acceptance.md).

Final captures: `/tmp/opencode/expert-phase5-final-jw7hiY`, exact CLI captures
`/tmp/opencode/expert-phase5-cli-U4diYj`. Sequential unchanged regression captures:
`/tmp/opencode/expert-regressions-JKMelq` (Phases 4/3/2b/2/1 remain
368/295/233/486/30 each; frozen hashes/inventory unchanged).
Runtime is working-tree wdos `c6fb742f5ce31464e62cbd1c3b3fcbf50bed415a`,
Node `v25.8.2`, with existing unrelated changes—not a clean-release certification.
All 59 package Lisp files pass the actual reader; three new Node scripts pass
syntax checks and six invalid/no-match/missing/duplicate selections refuse.
Scoped whitespace checks pass. No staging or commit was performed.

**Done criteria:** the finite offline walkthrough and EOF-safe application work
in both actual evaluators and the plain compiled CLI without console APIs.
At Phase 5 sign-off G1–G4 remained open. Later scoped G1/G3 recovery/failure and
G4 bounded-rounding closures are in `g1-recovery.md`, `g3-failures.md` and
`g4-reference.md`; G2's later focused evidence is in `g2-optimization.md`. Phase 5 evidence alone does not establish
Phase 6 delivery, benchmarking, broader coexistence or later parity acceptance.
