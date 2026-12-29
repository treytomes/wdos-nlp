# Phase8 — bounded offline session, CLI and guided questioning

The optional `parity/` adapter is separate from the Phase5 application. Import
is quiet and backward-only: no domain, inference, input, service, environment,
credentials or save is selected.

```lisp
(run-file "/home/nlp/expert/parity") ; guarded exact init.lisp
(require "/home/nlp/expert/parity/cli.lisp")
(define s (expert-session-open))
(expert-session-run! s input output) ; caller-owned ports
(expert-session-close! s)
```

For native CLI, stage the **whole package**, not only its parity folder: the
CLI mounts the target directory at `/home`. A staged root initializer containing
`(run-file "/home/nlp/expert/parity/cli.lisp")` supplies that layout. Host flags
precede the target; application flags follow it. `run-file` remains path-only;
the script host's `command-line` supplies arguments. The exact CLI runner
includes both wrapper forms. See WDOS_ROOT manual04 for these host contracts.

## Ownership, history and explicit inference

* One record exclusively leases an **empty** VM KB, owning validated
  schema/facts/rules documents, copied settings/paths, ordered claims,
  bounded history, network lifecycle, injected hooks and transient ask metadata.
  A second live object, existing legacy KB, closed object or foreign
  base/rule/claim replacement refuses. There is no implicit global rebinding or
  context switch. Separate fresh VMs provide isolation; shared-VM independent
  contexts are not implemented. This is not a hostile namespace/security sandbox.
  Existing or subsequently introduced legacy OAV frames refuse too. Existing
  domain/schema-only knowledge also refuses; schema identity joins the lease
  fingerprint. Opening/closing must not erase non-SPO caller knowledge.
* Unique corrections replace claims **at their positions** in either unique
  direction. Exact SPO/written-at/CF retraction removes that claim, not every
  timestamp of a triple. Re-added claims append. Legacy engine prepend/agenda/
  index order is unchanged. Fact additions, corrections and retractions have
  snapshot undo; rule registration is not a fact-history entry.
* `expert-session-add-group!` prevalidates1..32 injected fact strings as one
  undoable answer group. No transport, request-attempt authority, discovery or
  service-reply parsing is fabricated. Provider-stamped data cannot correct an
  authored source-free unique field; earlier same-identity authored protection
  remains. Broader provider disagreements belong to Phase9/12.
* Changes install through existing reset/assert/rule hooks, discard stale derived
  state and mark a previously used network `dirty` (an absent network stays absent).
  Only `/forward [PREDICATE]` explicitly rebuilds/reconciles under the existing
  signed-CF/snapshot-negation policy. It reports derived triples separately from
  base claims and their underlying justifications. Queries/admission/undo/load
  never forward-fire.
* Validation failures preserve state/paths/history. Arbitrary commit hooks can
  leave partial engine state and fault the lease. Foreign-state close refuses
  rather than deleting it; use a fresh VM after refusal. There is no callback
  rollback, durability, allocation-failure or forced-termination cleanup promise.
  Earlier G1/G3 contracts remain authoritative.

## Dispatcher, commands and storage

Ground calls assert; variable calls query; `head => body` registers a rule;
groups run a transient body. Reserved constraints/whitelisted expressions
evaluate, never store. Standalone scalars report parsed values. Temporal
scalar/clock operations remain Phase9. Unknown nested calls and variable
predicates refuse under P7-D08; no reader/evaluator or stored-text fallback.

Commands: `/exit`, `/help [NAME]`, `/facts`, `/rules`, `/depth`, `/verbose
[ON|OFF]`, `/nlp [ON|OFF]`, `/retract FACT`, `/undo`, `/forward [PREDICATE]`,
and all six facts/rules/schema `/save-*`/`/load-*` commands.
**`/why` and `/conflicts` refuse Phase9; `/mermaid` refuses Phase10;
`/online` refuses Phase12.** Recognizing a refusal is not feature implementation.

Newly typed bare filenames gain `.kb`; double-quoted paths preserve spaces. Successful
operations update remembered paths; omitted paths use the old path, or refuse
if none exists. Paths are canonical local VFS files; URL and device paths refuse
before file I/O, including tilde/dot/parent aliases of `/dev/net`. This prevents
implicit HTTP acquisition or competing device readers under hard-offline policy.
Remembered paths are reused exactly, even for an extensionless
file loaded through an explicit CLI component flag. Loads stage all three components together, then clear history
for facts replacements only. Rules/schema replacements retain fact history;
undo validates old facts against the current rules/schema rather than restoring
component choices. Refused undo retains state/history. Failed loads preserve old
state/paths/history. Saves refuse existing output, including a remembered
existing destination; they do not overwrite or infer atomic/durable publication.
Provider write failure can leave partial new output. Undo does not undo files
or path selection.

## Asking, options and presentation policy

The actual missing-fact collector searches rule prerequisites rather than
asserting the head. Recomputing search after filling a prerequisite carries its
grounded answer to later conditions and skips already-provable facts. Introduced
rule variables are labeled separately from query variables. Ground facts are
offered for confirmation; typed whole facts explicitly say **not an inferred
proof**. Enums/booleans accept numbered or literal choices; strict numeric parsing
keeps numeric fields numeric. Invalid answers re-ask at most3 times.

Blank, decline, `/cancel`, EOF and drain limits stop safely. `/undo` and
`/retract` during asking use the same reader and restart the changed query.
Ordinary unwind clears ask metadata; caller ports and unread trailing input
remain owned by the caller.

Application options: `--depth` (default8;0 facts-only), `--min-confidence`
(default0), `--verbose`, `--nlp`, `--offline`, `--domain`, `--facts`, `--rules`,
`--schema`, `--log-level`, `--help`, `--version`, `--no-color`.
Unknown/duplicate/missing options and wdos host flags refuse here. The adapter is
**hard offline even without `--offline`**. Logging is explicitly injected and
not imported from the environment or printed to machine stdout.

`--min-confidence` **labels**, never filters, legacy-selected weak answers as
“a guess”. It does not change the legacy0.2 threshold, consensus or fabricate
reference zero-confidence answers. P7-D01/C11/C12 differences remain. Direct
authored annotations are printable; derived answers never invent conclusion
windows/source authority. NLP means deterministic dashes-to-words, not a model
or semantic paraphraser. Selected proofs remain bounded Lisp reports, not
byte-identical MiniScript trees. Fully open symmetry remains a shared backward
limitation; the Phase7 ground/open/explicit-forward witnesses are unchanged.
Transient `or` reports check each selected alternative before printing its
grounded facts; an environment proving one branch never certifies another.
Injected logging actually filters severity (default warning); startup is info.

## Bounds, evidence and reproduction

128 commands;4096 retained input chars with65536 drain cap;128 claims/rules;
64 undo groups;64Ki serialized characters/state;1Mi serialized characters/history.
Admission refuses rather than evicts. Asking has32 rounds/3 attempts; answers
cap128 distinct rows. Canonical documents/proofs retain earlier size/node bounds,
and output remains finite/plain under independent host byte/deadline limits.
These are owned data/work bounds, not measured RSS/physical latency.

```sh
node dev/nlp/expert/run-phase8.mjs
node dev/nlp/expert/check-phase8-cli.mjs
node dev/nlp/expert/check-phase8.mjs
node dev/nlp/expert/capture-phase8-reference.mjs
node dev/nlp/expert/differential-phase8.mjs
node dev/nlp/expert/stage-phase8.mjs
node dev/nlp/expert/validate-phase8.mjs
node dev/nlp/run-expert-tests.mjs
```

Focused tests:150 per actual VM (session81, asking30, options/ports26,
history/ownership13). CLI:17 exact stdout/stderr/status cases, complete disposable
package, read-only native mount, fresh ephemeral saves. Six hand-derived session
final-state/witness cases pass in original C++ MiniScript and both actual wdos
VMs (12 target runs); corpus has no expectation-update path.

Original capture `/tmp/opencode/expert-phase8-reference-CeLAcp` uses private pinned
staging, the exact Phase7 interpreter SHA, original session and audited import-free
repl gitlink `003384ab6e6550d050d4b3786f0232e1af2dc0ac`. Providers are null/offline.
Raw transcript strings/hashes are in `phase8-reference.json`. No personal `.env`,
main, bootstrap, host keys or networking. This is not the full2079-line original
session suite or delegated CLI/repl/logging suite.

The initial64-addition reference history test exceeded one unchanged datum budget.
Accepted setup performs the **same64 real additions** in eight explicit8-addition
datums before all13 assertions; no synthetic history, skipped check, retry or
budget increase. Other initial development failures: test parentheses, unsupported
multi-list map/take, exact/inexact expectations, MiniScript nonlocal assignment,
late relative forward import and WM metadata-entry shape. Failed attempts are not
counted as parity successes.
The final ownership review also added explicit OAV refusal with retained-value
witnesses; a KB can contain caller knowledge even when its SPO list is empty.
A final path-memory witness caught completion being reapplied to an extensionless
file loaded through CLI options. Completion now applies only to newly typed
names; exact remembered-file reuse, save refusal and unchanged bytes are tested.
An additional report review caught a failed `or` alternative being printed as
though proven; the adapter now checks branches explicitly, with a paired
and/or regression. No engine query algorithm or original expected corpus changed.

Phase7 corpus/captures/inventory/decisions and earlier immutable fixtures are
untouched. `phase7-preserved.json` is not regenerated: `phase8-delta.json` names
only approved later catalog/staging-tool changes with original/current hashes.
The source-free historical verifier checks that distinction; current target
matrix witnesses evolve separately.

## Final validation

`node dev/nlp/expert/validate-phase8.mjs` passes **7,337/7,337 checks /79
isolated runs**, status0/empty stderr, at
`/tmp/opencode/expert-phase8-validation-YVRWE1`. Its **175 functional/test/tool/
capture and explicitly named runtime inputs** are SHA-identical before/after.
This includes all **7,020** earlier checks, every original suite/count, G1/G2/
G3/G4 and indexing witnesses; the addition is150 per VM plus17 compiled CLI cases.
The three runtime inputs are the runtime/compiler Wasm seeds and reference
interpreter, not a claim that every unrelated runtime source file was frozen.

`node dev/nlp/expert/stage-phase8.mjs` also completes successfully:
**317/317 engine/CLI checks**, **12/12 differential target cases** and the
**6/6 original-capture audit**, with all four validator subprocesses returning0
and empty stderr. The complete114-file source-free artifact is
`/tmp/opencode/expert-phase8-standalone-ydamBT`; its actual17-case compiled CLI
capture is `/tmp/opencode/expert-phase8-cli-li3atX`. Original-source and
interpreter overrides deliberately name absent paths, so target delivery does
not require a Git/source/binary sibling. The explicitly supplied WDOS_ROOT is
the only external runtime dependency. These317 checks are the300 focused VM
checks plus17 CLI cases, not an additional full7,337-check staged run.

The separate old Phase7 differential rerun passes24/24 in each actual VM and
C++ MiniScript (20 equal/four explicit deviations), at
`/tmp/opencode/expert-phase7-differential-gZszfH`. Its historical corpus,
captures and decisions are unchanged. The source-free audit verifies155 immutable
earlier files and the two explicit later implementation deltas against the
157-file historical manifest. Current matrix scope is29 scoped targets,
25 deferred and one shared limitation, not whole-feature/native parity.

Earlier successful7,333/7,335 catalog and staged runs are intermediate code
versions, not automatic retries or substitutes for this final frozen-code run.
Syntax, invalid-selection/no-match refusals, generated-view checks and scoped
whitespace checks pass. No Git staging/commit, unrelated edit, runtime/compiler
write or native browser/Tauri/editor launch was performed.

Physical browser/Tauri/editor acceptance is **unexecuted**. Phases9–15, reference
weak-confidence consensus, full temporal/source conflicts, diagrams,
services/acquisition and shared-VM independent sessions remain out of scope.
