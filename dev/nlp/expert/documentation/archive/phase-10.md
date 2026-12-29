# Phase10 — retained sessions and offline diagrams

## Complete — fixed-runtime qualification

**Phase10 is complete within the documented offline expert scope.** Completion
was recorded only after all three explicitly planned fixed-snapshot gates passed:

| Gate | Definitive capture |
| --- | --- |
| Full old+new catalog |8626/8626 checks,101 validated status0 runs,669 SHA-identical inputs; `/tmp/opencode/expert-phase10-validation-c6YV4A`;1231674ms evidence wall; actual metadata `2026-12-19T00:03:23.157Z` |
| Source-free current stage |1602/1602 engine/CLI checks,36 differential cases,18 unchanged capture audits,227 SHA-identical files, eleven status0 validators; `/tmp/opencode/expert-phase10-standalone-v53pzj`; actual metadata `2026-12-19T00:22:23.226Z` |
| Same-runtime regression |20/20 at `/tmp/opencode/expert-benchmark-6OyxqT`; reference/rete-24 2993ms; actual metadata `2026-12-18T23:39:56.777Z` |

All454 runtime/code/assets/manifest/external dependency inputs are identical
between benchmark/full/stage/final verification. All190 source inputs shared
between full and stage match. The102 expert production/test Lisp/KB sources
retain aggregate SHA-256
`de1dda9ac19aa2826b98d4c4638ebace13a42b9a7812517fa2f87a7e939520f9`;
full669-input snapshot digest is
`9bda5315a35d47d7f138cb98dd90e95c95d09904bd188c1597c70a84649b012a`.
Individual hashes,101 case statuses/timings and runtime manifests are in the
capture's `evidence.json`, `cases.json`, stage `results.json` and snapshot manifest.

The private runtime remains `/tmp/opencode/wdos-runtime-fR491a`:
`runtime-snapshot.json` SHA-256
`30d329bbe9cfd822257d7ef615ea90cee35c4a61154b1707f76e04d454080274`;
379 files/9515410 bytes, before/copy/after/final equality,111 seed paths,93-module
closure, no external Node packages, no code/data symlinks or Git metadata. Origin
revision57665567... was **dirty working-tree data**, not a clean release. No
mutable original-checkout lookup was used in qualification. Node/Python binary/
isolated standard-library inputs are separately pinned; OS/kernel/libc/filesystem
and physical rendering/native engines are explicit assumptions/exclusions.

Prepared G3 passes12/12 inside the full catalog at `expert-g3-failures-sYBmqP`,
actual metadata `2026-12-19T00:03:12.273Z`:13 production dependencies/12 original
entry sources/25 compiled modules; cold observation7241ms (not an8s pass), setup
11007ms, readiness911–1004ms; both actual8000ms deadlines exit124 at8099/8105ms with
the original exact diagnostics and schema-only/partial leftovers. No evaluator,
per-case/output budget, SourceWindow/CF/default/identity/proof/G1/G3/G4 contract
was widened or weakened. No Phase11 work, runtime/source-origin edit, additional
agent, network/personal app or staging/commit was made.

Only completion documentation/audit hashes are updated after qualification;
final delivery is rebuilt from unchanged qualified functional sources. The
previous pending plans, incomplete inventory and mutable-runtime failures below
are historical, never reclassified as passes.

## Planned fixed-runtime qualification

The owner authorized a new qualification against a private immutable runtime
copy, without editing or coordinating the mutable origin. The usable snapshot is
`/tmp/opencode/wdos-runtime-fR491a`; manifest `runtime-snapshot.json`, actual capture
`2026-12-18T23:30:18.499Z`, origin revision
`57665567d1e55b47f75ec2f67b4acabab96ae564`, origin dirty=true. This is working-tree
code/data, **not a clean release**. Its379 files/9515410 bytes have identical
before/copy/after/final source hashes and inventory digest
`3f49a1454f95edccf3ab12ca61bc560bf22145b0525fb1a58cfc600d3eb7862c`.

Snapshot code/assets/lib/usr/bin/tools/package/transcript data are regular copied
files, no symlinks or Git/user environment/home images/keys/node_modules/caches.
Code/data files are read-only444 and directories555. Static Node module closure
and111 actual CLI/VM seed paths are covered. The first unused byte-integrity copy
`wdos-runtime-EUXIEr` lacked usr/games/util seed data and was rejected by preflight;
no qualification used it, and the sealed copy was never extended in place.

`runtimeInputs` verifies the complete inventory and source hashes before/after
qualification, plus the separately pinned Node binary and isolated system Python
XML interpreter/loaded standard-library source/cache/extension files. Python runs
`-I -S -B`, without user-site/environment modules. Node injected module/cache
environment is refused. There are no external Node packages. OS/kernel/libc/
filesystem are host assumptions, not a claimed immutable machine. Snapshot metadata
never reads the origin during testing; Git-less benchmark reporting uses the
manifest's descriptive origin, not a parent/source Git lookup.

All existing evaluator/per-case/output budgets and G3 preparation/source identity
remain. The explicitly planned new full8626/101, staged1602+36+18 and20/20 benchmark
runs use this same snapshot via WDOS_ROOT; prior focused/capture passes are not
substitutes. Source drift during capture refuses that capture, with no automatic
retry. Final completion is pending these fixed-runtime runs.

Phase9 was committed as `d6f20f2`, after its final audited handoff.
**Current infrastructure blocker:** the full attempt
`/tmp/opencode/expert-phase10-validation-evlwp6`, actual metadata
`2026-12-18T22:45:49.906Z`, validated82 runs /7538 checks before failing
`phase9-core/reference` on a shared runtime syntax error:
`/home/trey/projects/wdos/src/fs/vfs.js:545`, `toastProvider(...)` outside the class
closed at543. `node --check` confirms it. This is not an expert assertion failure,
an aggregate timeout or a pass: the capture is retained at441847ms wall/status1.
Its216 expert/three-named-runtime hashes stayed unchanged, but that old snapshot
did not cover the edited VFS host source. Current Phase10 validation/staging now
also conservatively watches runtime src/lib/host/seed inputs, read-only, before/
after execution. No runtime edit, automatic retry or budget change was made.
Full/staged sign-off requires the shared runtime to be repaired and held stable.
The first source-free attempt is also retained at
`/tmp/opencode/expert-phase10-standalone-mCXpBQ`: audit/check-phase8 passed and
run-phase8 passed, but the runtime-integrity gate detected changes to
`lib/documentation.lisp` and `lib/editor-file.lisp` during that validator. This is
not1602/1602 staged acceptance. The VFS source had been repaired externally.
The Phase10 benchmark passed20/20 at `expert-benchmark-dpjx6T` on seed
`53ba7050...` (reference/rete-24 2740ms); its three named runtime inputs were
unchanged. Host/library sources subsequently changed, so this is not a claim
that every current runtime source is frozen. No automatic
full/stage retries or runtime edits were made. Future staged runs retain the
complete runtime-before and per-validator runtime-after maps as well as statuses.

**Qualification is complete as recorded above.** The parent-authored47-check graph prototype is
preserved and extended with retained mutation/inspection, real command/export
integration and adversarial/XML tests. No Phase11 acquisition or Phase13 notebook.

```lisp
(require "/home/nlp/expert/parity/diagram.lisp")
(expert-diagram-mermaid (expert-base-claims) *expert-domain-schema* *expert-rules*)
(expert-diagram-svg (expert-base-claims) *expert-domain-schema* *expert-rules*)
```

Both builders use the same copied graph. `expert-diagram-shape` returns
`(nodes edges attributes symmetric-predicates skipped)`; visual edge/attribute
records retain **all individual claim metadata**, even when one visual triple
represents multiple claims. This is display deduplication, not claim merging.
Plain triples have the core omission defaults. Session snapshots verify ownership
and do not query, infer or write.

Unknown schemas treat objects as entities; text fields (including `unique(text)`)
are edges; other typed values become attributes. A single swapped-variable rule
identifies symmetry; no predicate name is hard-coded. Nonground/nonscalar facts
are explicitly listed as skipped, never fabricated as named entities.

Sequential generated IDs preserve typed entity distinctions and cannot collide
with user labels. Text is escaped for each output format. SVG has static
geometry/text and a local arrow marker, no script, links, external resource or
foreignObject. Breadth-first generations handle cycles/disconnected components;
relation labels use a separate nonoverlapping legend. SVG labels explicitly clip
with `...`; the graph and Mermaid retain full data. This is not byte-identical
reference layout or physical renderer certification.

Bounds:256 claims,128 schema entries/rules,64 nodes,128 edges/attributes,
1024 characters per scalar label and262144 output characters. Invalid controls
and excess bounds refuse. SVG/graph construction performs no file I/O, native
picker, rendering, network request or automatic browser launch.

The original47 independent tests cover exact simple Mermaid, typed-ID collisions,
symmetry/constant-rule refusal, metadata preservation/copies, injection/control/
bounds cases and frozen-family counts (15 nodes,24 edges,30 attributes).

```sh
node dev/nlp/expert/run-phase10.mjs
```

Current focused suites are47 diagram,95 retained-network and43 export/XML checks
per actual VM; the real standard parity CLI adds13 exact cases. The full catalog
contract is the old8243 checks plus383 new checks: **8626/101 isolated runs**.
The complete current source-free contract is1602 engine/CLI checks,36 differential
cases and18 unchanged original capture audits, eleven validators.

## Retained session API

```lisp
(require "/home/nlp/expert/parity/init.lisp")
(define s (expert-session-open))
(expert-session-network-open! s) ; no reset/load/inference
(expert-session-network-add! s '(("a" p "b") #f 1 #f))
(expert-session-network-rules! s
  '(((?x q ?y) ((?x p ?y)) 1/2 0)
    ((?x q ?y) ((?x p ?y)) 3/5 0)))
(expert-session-network-advance! s) ; explicit actual retained Rete
(expert-session-network-derived s 'q)
(expert-session-network-reasons s '("a" q "b"))
(expert-session-network-explain s '("a" q "b"))
(expert-session-network-statistics s)
(expert-session-close! s)
```

- `expert-session-network-open!` enables incremental mutation for the same
  existing lease, without reinstalling or clearing its KB/network. Before that,
  legacy session mutation retains its historical reinstall semantics; annotations
  are always core in either mode, not opt-in.
- `network-add!`, `network-retract!` and `network-correct!` take structured core
  claims `(triple timeframe cf source)`; correction additionally takes new CF.
  Retraction/correction identifies the old individual claim, not every triple.
  `network-hold!` accepts1..32 `(add claim)`, `(retract claim)` or
  `(correct claim new-cf)` edits: pure whole-batch validation, one undo group,
  then only the net exact core operations. No arbitrary transaction callbacks.
- Accepted mutation enables retained mode. Existing session assertions/rules/
  undo/component commits then share that publication path. Base carrier authority
  and accepted order are preserved; duplicate/no-op edits change no history or
  memory. Rules use the existing invalidation/rebuild hooks. Schema replacement is
  a documented whole-network boundary, not claimed a fact delta.
- Reconciliation is only explicit `network-advance!` or existing `/forward`.
  No automatic inference, reader, domain load, HTTP or native picker. Unchanged
  input reuses actual WM/activation/beta/node memory; unrelated fact changes leave
  unaffected beta memory and join counts unchanged where covered by the tests.
- Same owner checks,128 claims/rules,64 history groups,64Ki characters/state and
  1Mi characters/history remain. Asking/foreign/faulted sessions refuse. Validation
  fails before effects; arbitrary core hook failure can leave partial state and
  faults the lease. No rollback or automatic foreign-state rebinding.

`network-facts [predicate]` returns copied `(origin carrier status)` rows:
authored base carriers first in accepted order, then actual retained scopes in
the engine's stable discovery order. `network-derived` filters derived rows.
Statuses are authored/positive/negative/inconclusive/stale: raw inconclusive or
stale metadata is retained and never relabeled as authored/current supported truth.
Reasons are actual activation records at original strengths, not a fresh chainer.
Explain uses selected retained consensus/contribution proofs, including signed/
inconclusive evidence; stale proofs are explicitly absent. Inspection copies
refuse above512 rows/records or262144 serialized characters; scalar statistics
have a4096-triple staging cap and introduce no new image/resource authority.
`network-skipped` observes nonground conclusion tokens only, or says not-reconciled;
no-match is not unsupported. Invalid/unsafe rules refuse admission, never silently
disappear. Explicit sources are injected data, never fabricated/provider-fetched.
Canonical `.kb` output still refuses unsupported signed/numeric metadata before
opening output; diagram metadata is a different data format.

## Graph fidelity and format adaptation

`expert-session-diagram [base|all|predicate]` does not reconcile. Base is the default;
all/predicate adds raw retained carriers and freshness tags, retaining every origin,
written window/source, strength and contribution/proof record. A visual edge is a
relation group, not a supported-belief assertion. Input bounds visibly refuse
oversized all-closure views; they never truncate evidence.

Mermaid quotes/escapes all user text, including backslash/hash/backtick/percent
so labels cannot break quotes or introduce preprocessor directives. SVG contains
only generated boxes/lines/self-loop paths/text/local markers and escaped metadata,
no scripts/foreignObject/links/external resources or user executable attributes.
The metadata element carries the copied graph as Lisp **data**, never code to load.
Compound plain data is skipped visibly and copied (vectors too); opaque authority,
cycles/excess depth/size and invalid XML/control text refuse before output.
Metadata staging caps65536 visits,64 nesting levels and262144 scalar units.

Breadth-first generations/disconnected/cyclic restarts and the separate relation
legend are intentional adaptations, not byte-identical reference placement.
IDs are visible in SVG boxes; node/legend labels clip explicitly while graph and
Mermaid retain original data. Endpoints clip to box edges so arrows are visible;
self-relations use outside loops. Rational geometry converts to valid finite SVG
decimal numbers without changing inference arithmetic. Both-VM XML readback and
native standard-library XML parsing validate structure/security, not physical rendering.

## Standard commands and fresh export

`/network` enables retained edits; typed facts/rules and `/undo` then preserve
the network until explicit `/forward`. `/mermaid [BASE|ALL]` prints only text,
without automatic infer/write. `/export-diagram PATHBASE` writes
`PATHBASE.mmd` and `PATHBASE.svg`, default base graph. It validates the same graph,
both complete outputs and both destinations before either open; existing files
or directories refuse. Only explicit local `/home/**` or `/tmp/**` paths, no
device/URL/control/traversing-outside names; cwd and caller input remain unchanged.

The pair is **not atomic or crash durable**. A failure may leave a complete first
file and a prefix of the second. No automatic deletion of prefixes/unowned callback
effects, no rename/fsync promise. Ordinary VFS/provider restrictions still apply;
freshness is not a hostile-concurrency snapshot. Tests write only fresh memory or
disposable writable native mounts. Version/help changes are explicit Phase10
feature evolution; original Pharo/MiniScript source captures and corpus are unchanged.

## Acceptance commands

```sh
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/run-phase10.mjs
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/check-phase10-cli.mjs
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/benchmark.mjs
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/validate-phase10.mjs
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/stage-phase10.mjs
```

The Phase9 validator's frozen8243/94 contract belongs to the committed Phase9
qualification; the new validator requires every old+new case. Per-case/evaluator/
output limits are unchanged; bounded outer orchestration sums the actual invocation
plan. Source-free staging carries historical evidence and the explicit Phase10 SHA
layer, never requires Git/original sibling binaries, and validates unchanged input
hashes. G3's prepared production fixture and its13 literal dependencies are unchanged.
Current full/staged/benchmark capture status, not focused totals or prior phases,
determines final completion.
