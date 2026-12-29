# Phase 6 — repeatable validation, recovery and delivery

2026-12-16. This phase does **not** implement Phase 7+ micro-expert parity.
The original Phase6 work made no engine/runtime/compiler or default API changes, increased VM budgets,
publishing, root initialization, personal hosts or source checkout changes.
Phase5's authorized application was preserved during that work.
This document retains historical validation attempts; see
[current status](status.md) for later scoped closures and remaining acceptance.

**G2 update 2026-12-17:** a narrow backward matching optimization now completes
the retained full-rule110-pair workload in both actual VMs. No runtime/compiler,
memo keys, deduplication or budgets changed. See [g2-optimization.md](g2-optimization.md)
for the mechanism, explicit custom-policy fallback and independent regression
fixtures. The failing original baseline below is historical, not relabeled.

## Repeatable commands

From the lisp-wdos root, adjacent `../wdos` or explicit `WDOS_ROOT`:

```sh
node dev/nlp/run-expert-tests.mjs
node dev/nlp/run-expert-tests.mjs --list
node dev/nlp/run-expert-tests.mjs --vm compiled --suite backward-chaining
node dev/nlp/run-expert-tests.mjs --file nlp/expert/test/test-domain.lisp
node dev/nlp/expert/benchmark.mjs
node dev/nlp/expert/benchmark.mjs --vm reference --workload g2-full-rule --diagnostics on
node dev/nlp/expert/stage-check.mjs
```

The unified runner calls original phase runners rather than inventing another
evaluator. Each suite/VM has independent test registration and singleton state,
actual `/home/nlp/expert` memory VFS, positive exact check/PASS summaries,
90-second child/1MiB output limits and unchanged upstream execution budgets.
Selection is exact name or listed relative file, never an empty success.
Unknown/duplicate/missing selectors refuse. Domain/schema/expression/loader are
the existing 233-check domain suite; roundtrip, reports, legacy, provider and
Phase 5 suites remain separately visible. Frozen hashes and source inventory/
independent expected contracts are checked without regenerating source evidence.
No Pharo coverage instrumentation is available or claimed in wdos.

The default expected total is **3162 checks**: 1558 per evaluator, synthetic
console16 per evaluator and actual compiled CLI14. Nine additional host-only
summary-validator witnesses reject zero/wrong/missing/duplicate/error summaries;
they are not included in VM totals. Six command-selector refusals are checked
separately. The validator does not accept exit status alone.

Actual compiled CLI captures reuse Phase 5's finite full-package disposable
staging: the wrapper's **parent** becomes `/home`, so siblings remain available.
Every capture checks stdout, stderr and status. Saves target fresh VM `/tmp`;
no writable real home. The 16-check console fixture per evaluator is production
TextDisplay/Machine/input-owner evidence, not physical browser/Tauri acceptance.

## Ten original source contracts

Pinned authorized source `9af692cc77d756cd12ad51c3f05708090f0cb6ed`;
original Pharo captures total **848**, unchanged in `pharo-baseline/`.

| Source suite | Original checks | Actual wdos contract mapping |
| --- | ---: | --- |
| knowledge-base | 90 | `knowledge-base`, 90 |
| inference-core | 137 | `inference-core`, 137 |
| names | 7 | `names`, 7 |
| data | 6 | `data`, 6; explicit legacy family only |
| temporal | 21 | `temporal`, 21; numeric half-open engine time |
| backward-chaining | 167 | `backward-chaining`, 164 + `deferred-explanation`, 3 |
| forward-chaining | 124 | `forward-chaining`, 124, private memory/join/index assertions retained |
| explanation | 150 | `explanation`, 150, original expected traces/proofs |
| persistence | 50 | `persistence`, 50, explicitly legacy v1 |
| views | 96 | **NOT ported wholesale**; Pharo panels/tables/markup/test-console diverge |

The first nine source contracts are 752 checks. Phase 5's pure text report,
CP437-safe console and singleton command adapters have their own independent
bounded content/state/ownership tests; they are not 96 exact Pharo presentation
checks. All ten original records stay visible; 99.1% historical coverage is
not a wdos acceptance metric.

## G1: chosen recovery, not transactions

**Update 2026-12-17:** the scoped ordinary-error recovery contract is closed.
`g1-recovery.md` records 28 additional owned mutation-family boundaries and
**672/672 checks in each actual evaluator**, including incomplete CF/window/
record/index publication, independent controls and cost evidence. Original
Phase 6 totals/captures below are historical; the new suite adds 1344 checks
and two isolated runs to the unified catalog.

Keep the existing partial-state API. For ordinary failure, first remove or
repair the failing trusted callback/adapter, then call
`expert-reset-derived-state`, then explicit `expert-run-inference` (or the
domain wrapper with the same explicit date). This discards the owned derived
graph and rebuilds from retained authored facts/rules, **not** the pre-run WM.
A full domain replacement uses the existing validated loader. Unknown damage,
native trap or forced host termination requires a fresh VM and explicit
authored-data reload; unsaved changes/external effects are not recoverable promises.

Owned mutation inventory: base/OAV/derived lists; CF/base-CF/recency/interval
tables and assertion clock; rule list/listeners; activation records, support/
derived indexes; Rete alpha/beta/pair memories and dirty/retracted queues; memo;
domain schema/documents/claims; scoped time/calendar/unifier/view/snapshot.
Alias holders can retain old lists/tables after reset. Listener order is public
behavior; foreign mutable cells, port/file writes and external devices belong
to callbacks, not a rollback journal. A shallow WM copy cannot recover this graph.

| Design | Evaluation |
| --- | --- |
| Journal rollback | Must journal every table/list/index/clock plus alias writes and restoration failures; cannot undo arbitrary listeners; not approved/implemented |
| Staging + swap | Would need all callbacks to address staged state; swaps break existing aliases and change listener timing; not an unannounced default API fix |
| Isolated VM | Strongest owned-state failure isolation; explicit host lifecycle and authored-data transfer, loses unsaved VM state; no external-effect rollback |
| Existing reset/rebuild | Chosen, bounded and tested; no new transactional API/guarantee |

`phase6-recovery` has **33 checks per actual VM**: failure after real derived
recomputation, KB notification, and activation/index reconciliation; restored
temporary views; cleared graph/memo; independent expected five-fact closure,
numeric CF=1 and one justification each; rebuilt state compared to independently
seeded control. External effect persists and authored-list alias stays intact.
These are representative owned boundaries, **not** every individual mutation/
allocation or arbitrary restoration failure. Original positive-limit/negation/
adapter/commit/provider witnesses remain in the unified run. G1's stronger
transaction/all-boundary guarantee is not advertised.

## G2 and controlled performance

Current independent fixtures: **g2-regression50/50 and g2-family121/121 per VM**.
The family runner retains all54facts/18rules/50schema entries and250derived facts,
with separate load/forward/query datums. A first uninstrumented successful sample
at `/tmp/opencode/expert-benchmark-runHvH` records query**3043ms reference /
5451ms compiled**, both110pairs; forward2656/3363ms. Whole-child6522/14899ms and
RSS253556/386780KiB are host measurements, not Lisp allocation. An intermediate
candidate passed compiled9381ms but still failed reference; its capture
`/tmp/opencode/expert-benchmark-4WjW1n` remains a partial failure.

`benchmark.mjs` retains stdout/stderr/status for every workload and writes metadata/
results in a printed fresh `/tmp/opencode/expert-benchmark-*` directory.
Failure/timeouts return nonzero, never expected-pass. No historical transcript
is manufactured: these are new explicit reproducible workloads.

- Frozen 54-base/18-rule/50-schema family, fixed date **2026-12-16**.
- Exact new combined question: `shares-age-group-with(?x,?y)`.
- Independent expected set: ordered distinct pairs within the ten known adults
  and five known children: **90+20=110**. Not derived from engine output.
- Controls: fresh backward; forward with retained-fact answers; post-forward
  fact-only query after explicit rule removal; post-forward full unchanged rules.
  Load, forward and query run as separate datums; no budget widening or trimmed
  source domain. Explicit rule removal is a control, not a new query default.
- Backward joins: n=8/16/24 edges `(i edge i+1)`, three ordered goals, exactly
  n-2 environments; repeat same question measures warm memo.
- Rete joins n-2, first-edge retraction n-3; remaining-chain transitive closure
  n(n-1)/2; aggregate count n-1 followed by reassertion count n.

Timing: cold child/VM per workload, imports and setup separated from measured
Lisp monotonic phases. Parent wall includes process/boot/compilation; warmed
query phases do not. Child maxRSS is OS high-water KiB including host/worker,
**not** Lisp allocations or VM-only memory. No forced GC; one sample per command,
repeat for distributions. Metadata includes Node/OS/CPU, runtime path and runtime/
compiler/interpreter SHA-256; working-tree runtime is not release certification.
Heavy workloads run sequentially. Historical Pharo 0.8/36/508 seconds are not
wdos benchmark numbers.

Optional `phase6-diagnostics.lisp` wraps real query/memo/freshening/adapter
procedures only in a fresh benchmark VM. Counters include visited rejection,
memo hit/miss/entry count, freshen/adapter/Rete joins, raw vs distinct answer
counts. At most 128 visit-key examples and eight progress lines are retained;
normal entries never import it. Diagnostic timing is not uninstrumented timing.
Memo keys currently include full pattern/environment/time; fresh names/support
environments hinder sharing. Visited domain variant keys guard cycles but are
not full tabling; result dedup does not remove proof-search work. Adapters
can reevaluate broad input sets. Do not optimize these without baseline and
support/order/freshness regressions; no optimization was applied here.

## Coexistence and staged delivery

`phase6-coexistence` passes **12 checks per actual VM** with the actual existing
ELIZA initializer, VADER and full committed WordNet lemma data. Imports remain
quiet; expert facts/rules retain identity; dogs→dog, went→go and positive VADER
sentiment survive expert query/reset. No fake peers, downloads, bootstrap,
refresh, ELIZA interaction or automatic POS/model pipeline. This is minimal
known-import coexistence, not complete joint application or model certification.

`stage-check.mjs` builds a fresh explicit-allowlist artifact: expert runtime/
tests/domains/docs, selected host runners and evidence, real peers/data/notices.
It omits personal root init/images, source generators and source repositories.
Each copied file is SHA-inventoried; unified checks run from that staged cwd
with **only known external WDOS_ROOT**. This is disposable delivery validation,
not publishing/installation or a claim the dirty original checkout is clean.

Public import/reset/singleton/path/save/failure contracts remain in README and
Phases 2–5: use cached file-relative require; no enforced namespaces; one KB per
VM; explicit load/query/forward/save; canonical fresh non-atomic output; legacy
v1 excludes OAV/settings/derived; session images separate. Physical Phase 5
acceptance remains unexecuted. G3's later supported failure-contract closure
does not promise external-effect rollback or durability; G4's later approved
bounded-policy closure is in `g4-reference.md`. G2's later focused closure has measured
validation results below.

## Captured baseline (not a pass-all performance claim)

This section records the **2026-12-16 pre-optimization baseline**. Later G2
success does not turn any of its failed workloads into historical passes.

`node dev/nlp/expert/benchmark.mjs` exits **1**, **15/20** workloads pass.
Retained summary/metadata: `dev/nlp/expert/phase6-baseline.json`; full captures
`/tmp/opencode/expert-benchmark-nB84iA`. Linux/x64 Ryzen7 PRO7840U, Node25.8.2,
dirty wdos `c6fb742f5ce31464e62cbd1c3b3fcbf50bed415a` with hashes in the evidence.

| Workload | Reference timed phase ms | Compiled timed phase ms |
| --- | --- | --- |
| Backward8/16/24, first query | 4 / 6 / 13 | 3 / 5 / 7 |
| Same queries warm memo | 0 / 0 / 0 | 0 / 0 / 0 |
| Rete8/16/24 join | 7 / 34 / 25 | 9 / 23 / 18 |
| Retraction | 6 / 42 / 157 | 4 / 32 / 109 |
| Recursive closure8/16/24 | 77 / **budget failure** / **budget failure** | 44 / 4846 / **transcript60s failure** |
| Aggregate update8/16/24 | 5 / 4 / 8 | 7 / 12 / not reached |
| G2 fresh backward110 | 946 | 26973 |
| G2 forward then retained-fact110 | 4014 + 25 | 7694 + 33 |
| G2 forward then fact-only110 | 4419 + 34 | 7516 + 42 |
| G2 forward then full rules | 4120 + **datum-budget failure** | 7391 + **transcript60s failure** |

Whole-child RSS high-water ranges: reference114164–251336KiB,
compiled297048–370368KiB. Cold walls, setup phases and per-case memory are retained
in JSON. Zero-ms memo measurements are clock-resolution observations, not zero
work. One sample is not a statistically robust speed comparison.

At this baseline G2 remained **open in both evaluators**: the compiled full-rule workload also
fails its unchanged host deadline. No compiled-only success is claimed.
Supported alternatives demonstrated here: ask before forward, or inspect/filter
`expert-all-spo-facts` after explicit forward; fact-only control removes rules
explicitly, so it is not proof search or a silently changed default API.
The 110-pair retained-fact answer is not an alternate-support/proof-parity claim.
Larger recursive closure is also uncertified. No safe targeted optimization was
justified/applied from these broad timing controls alone.

Instrumented full-rule reruns also exit1; retained counts/limits are
`dev/nlp/expert/phase6-diagnostics.json` (reference captures
`/tmp/opencode/expert-benchmark-H4dIV7`, compiled
`/tmp/opencode/expert-benchmark-4xYMk2`). Reference cumulative totals at interruption:
7903 calls, 24 memo hits, 7879 misses, 28152 freshenings, zero visited rejections,
80 adapters, 2462 Rete joins and128 capped key samples. Memo reached4263 entries
at the last7000-call progress sample, then ordinary query cleanup cleared it.
Compiled delivered forward progress only before60s; there is **no** invented
compiled post-query count or cleanup certification.

The low reuse/freshening evidence motivates investigating variant memo keys/
support-aware tabling, but blind canonicalization can merge distinct bindings/
supports, omit depth/policy/time context, alter proof/order and serve stale
answers. Serving retained WM alone is a different contract, not an optimization
of proof search. Current diagnostic code now resets counters before the query
and retains eight compact operator/environment-length/time key outlines; that
refinement is separate from the initial cumulative capture.

## Unified acceptance and staged attempt

Update 2026-12-17: approved bounded rounding policy G4-D1 is enforced by
**960/960 per evaluator** in `g4-vectors`, including queries, forward and proofs.
The current full catalog passes **6438/6438 checks / 64 isolated runs** on
2026-12-17, including both G4 suites, actual CLI/G3 cancellation and console
checks. Frozen hashes and all ten source-contract records remain verified.
The first 6438-catalog attempt passed every evaluator suite (including G1/G4)
but the outer unified runner timed out the entire 14-case CLI adapter at 90s.
This was not a CLI assertion failure or a successful full run. The adapter has
separately bounded cases; the unified outer budget now accounts for their count
(`90s * cases` for aggregate CLI hosts). Evaluator/per-case limits, output caps,
expected results and absence of automatic retries are unchanged.
The explicit rerun after that correction completed successfully; the first
aggregate-timeout attempt remains documented, not relabeled as a pass.

Update 2026-12-17: the unified run with G1 passed **4506/4506**, 61 isolated runs.
G3's 12-case compiled CLI suite subsequently passed and is now in the catalog.
Scoped closure/host exclusions are in `g1-recovery.md` and `g3-failures.md`;
the older totals and capture records below remain historical.
The focused unified `--suite g3-failures` run passes **12/12**, one real compiled
host run. The current catalog's expected full total is 4518/62 runs; a complete
4518-check rerun has not been recorded here.

`node dev/nlp/run-expert-tests.mjs` passes **3162/3162**, 59 isolated runs, status0
and empty stderr. Every original phase runner is invoked with exact selectors:
Phases1/2/2b/3/4/5 remain30/486/233/295/368/101 per VM; Phase6 adds45.
Host summary validator9 is separate. Captures:
`/tmp/opencode/expert-phase6-validation-v5lGho`, actual CLI
`/tmp/opencode/expert-phase5-cli-FiPPrz`; retained summary
`dev/nlp/expert/phase6-validation.json`.

Whole-child recovery suite cost: reference243ms/113440KiB maxRSS,
compiled4542ms/291664KiB. Coexistence: reference849ms/281704KiB,
compiled7653ms/406920KiB, including real full WordNet import. These are
boot/import/suite high-water costs, not reset-only allocations.

The first `stage-check.mjs` run **failed** at the existing reference
`forward-family` compound test's final repeated-forward scope: datum-budget
error and missing summary after35 emitted checks. No expectations/VM budgets
were changed and no automatic retry was added. Its248-file hash manifest and
full captures remain at `/tmp/opencode/expert-delivery-loFfFJ`. This is not a
successful staged run or an exact G2 query failure. A single explicit fresh
staged rerun is recorded separately; timing sensitivity near the reference
budget remains a repeatability limitation even if that rerun passes. Host load
and thermal causes were not independently measured.

Six invalid/missing/duplicate/no-match selectors refuse; six new Node files pass
syntax checks; all62 package Lisp files pass the actual reader; scoped whitespace
passes. No source generator/capture recapture, Pharo execution, model download,
personal app launch, Git staging/commit or source/runtime modification occurred.

Current optional diagnostic/key-outline smoke:
`node dev/nlp/expert/benchmark.mjs --workload backward-8 --diagnostics on`,
**2/2** actual evaluators pass; captures `/tmp/opencode/expert-benchmark-Il42hi`.
Both report18 calls, one memo hit,17 misses/entries/sample keys, zero visited/
freshen/adapter/Rete work and bounded operator/environment-length/time outlines.
This validates the refined optional instrumentation, not successful G2 proof search.

The single explicit fresh staged rerun **passes3162/3162**, status0 and empty
stderr, at `/tmp/opencode/expert-delivery-hSCMsN` (248-file SHA manifest; actual
CLI captures `/tmp/opencode/expert-phase5-cli-dRZwKh`; final job captures
`/tmp/opencode/expert-phase6-final-Npuhog`). No Pharo/source sibling, personal
init/image or model refresh/download is required; only external `WDOS_ROOT`.
The initial failed staged run is still retained. Later acceptance metadata is
not an input to that passing run. The current benchmark revision, including
independent frozen family SHA/length checks, also passes its2/2 diagnostic8-edge
smoke at `/tmp/opencode/expert-benchmark-SPQzNc`.

### G2 focused optimization evidence (2026-12-17)

`dev/nlp/expert/g2-evidence.json` retains exact limits/runtime hashes, historical
failure and intermediate partial success, two uninstrumented successful samples,
instrumented counters and current controls. Current working-tree runtime is
`d17497e38db764b472e0e536e9cc966f7ffb0f73`, dirty, runtime
SHA-256`e76b1ce568e1661fed8315a08c173372597dec9b89d1bc04fc58046ac7ec1a05`;
the original baseline used another runtime SHA. No runtime/compiler edits were
made by this G2 effort; historical timing differences are not same-build speedups.

The full sequential command `node dev/nlp/expert/benchmark.mjs` returns**1**,
**17/20** workloads pass at `/tmp/opencode/expert-benchmark-i6DtIR`.

| Current workload | Reference phase ms | Compiled phase ms |
| --- | ---: | ---: |
| Fresh G2 backward110 | 394 | 488 |
| Forward + retained-fact110 | 2623 + 30 | 3466 + 33 |
| Forward + explicit fact-only110 control | 2659 + 32 | 3500 + 39 |
| Forward + full-rule110 | 2623 + 3162 | 3294 + 5610 |
| Recursive Rete8 | 73 | 48 |
| Recursive Rete16 | datum-budget failure | 4579 |
| Recursive Rete24 | datum-budget failure | transcript60s failure |

The full-rule query still performs **10961 calls, zero memo hits, 2930
freshenings, zero visited rejects** in each VM's successful query-only diagnostic
sample at `/tmp/opencode/expert-benchmark-yidXkP`. Forward counters are printed
and reset first; the2462 Rete-join counter remains retained forward state, not
query work. Timing3412/6724ms is instrumented. It shows that this fix does not
replace rule search with memo sharing or WM-only answers. New optional counters
also separate rule candidates, full fact attempts and metadata reads.

The optional `--implementation before-g2` selector requires an exact G2 workload
and overlays only committed Phase4 **port** blobs (`4086950`) in a fresh memory
VFS. It performs no checkout or original-source lookup and never alters host
files; ordinary/staged runs do not need Git/source access. It provides a
same-current-runtime pre-optimization comparison when explicitly selected.
Unknown/duplicate/missing implementation selectors refuse like other selectors.

The explicit same-runtime before-G2 run returns1,**0/2**, at
`/tmp/opencode/expert-benchmark-AdmLdT`: reference load418/forward4080ms then
query datum-budget failure; compiled load146/forward7210ms then transcript60s
failure, with no completed query timing. Walls9900/60140ms and
RSS253992/373888KiB are host metrics. Runtime/compiler/interpreter hashes match
the optimized captures, providing same-build before evidence in addition to the
older historical baseline. No source checkout/host file was changed.

The two new G2 suites add342 checks/four isolated runs to the previously passing
6438/64 catalog: the current expected total is**6780 checks / 68 runs**.
All752 original mapped source assertions and existing G1/G3/G4/CLI/console
checks remain registered; frozen expected/inventory/Pharo/domain/reference files
are not regenerated. The optional `stage-g2.mjs` validates those two suites
and the exact full-rule benchmark in a fresh source-free SHA-inventoried artifact.

The first current6780-catalog attempt **failed**, retained at
`/tmp/opencode/expert-g2-unified-XjUHxS`: all earlier evaluator/CLI/G3/reference
console suites completed, but the final compiled console fixture read an empty
`/tmp/console-result` after observing file creation. Width1 deliberately has no
line-owner readiness gate, so creation can precede the worker's write. The fixture
now waits for the exact existing `"PASS style/caret"` contents before reading
results. All16 assertions,15000ms readiness/90s child and production limits are
unchanged. The focused compiled-console rerun passes16/16. This is a readiness
correction, not a retry or timeout-as-pass; the failed run is not a successful
full-catalog result.

Current static checks: seven changed Node tools pass `node --check`; thirteen
invalid/missing/duplicate/no-match/implementation/stage selectors refuse; all67
package Lisp files pass the actual wdos reader; scoped `git diff --check` passes.

The one explicit full rerun **passes6780/6780 checks / 68 isolated runs**,
status0 and empty stderr, at `/tmp/opencode/expert-g2-unified-KU47qG`.
It includes all6438 existing checks, all752 mapped source assertions per VM and
342 new G2 checks. Original phase counts, G1/G3/G4 closures, CLI14/G3failure12,
console16 per VM, frozen hashes and all ten source-contract records remain
unchanged. The prior console-race failure is retained and is not relabeled.

The focused source-free `node dev/nlp/expert/stage-g2.mjs` also passes:
**342/342 checks,2/2 full-rule workloads**, at
`/tmp/opencode/expert-g2-stage-hI8zUt` (99 SHA-inventoried files). The benchmark
capture `/tmp/opencode/expert-benchmark-rxwVj8` records current query
**3069ms reference / 5138ms compiled**, both110pairs, forward2618/3192ms,
walls6451/14272ms and host RSS251184/380428KiB. Runtime hashes match the explicit
same-runtime before-G2 failures. This is focused staged acceptance, not a newly
executed full-catalog staged run; only the artifact and external `WDOS_ROOT`
are required, not source/Git siblings, peers, personal init/images or network.

The final optional diagnostic run passes2/2 at
`/tmp/opencode/expert-benchmark-OubVoV`: query3277/5872ms reference/compiled,
both110pairs; each reports10961calls/zero hits,52758rule candidates/
2930freshenings,44060full fact attempts,4080metadata reads, zero visited rejects,
128capped keys and memo0 after normal cleanup. Instrumentation is optional and
is not imported by production entries; these timings are not uninstrumented
speed comparisons. The retained2462 Rete joins belong to forward, not query work.

After all fixed-symbol/empty/unknown-policy refinements, an additional explicit
source-frozen full validation **passes6780/6780 / 68 isolated runs**, status0 and
empty stderr, at `/tmp/opencode/expert-g2-final-1bnK5j`.
Its before/after SHA-256 inventories confirm all80 functional inputs (package
Lisp/KB and seven changed host tools) plus runtime/compiler/interpreter hashes
unchanged; whole-catalog wall390566ms is not query latency. This final capture
does not replace or relabel either the earlier passing rerun or the failed
console-creation race. No automatic retry, Git staging/commit, runtime edit or
production/per-case budget increase occurred.

**Outcome:** checklist implementation and disposable delivery validation are
established. The later G2 exact workload now completes in both VMs; larger
recursive closures and broader repeatability remain separate gates, so **full
Phase6 completion is not claimed**. G1/G3/G4 retain their documented scoped
closures, not transactions, durability or universal rounding/native-host parity.
Physical browser/Tauri acceptance remains unexecuted. No later parity phase is
implemented.

## Later exact-indexing follow-up

[indexing-optimization.md](indexing-optimization.md) documents the measured
Rete lookup/membership bottleneck, bounded update-local pair tables, ordered
query-local rule/fact buckets and one-pass joined CF/support normalization.
The first controlled same-runtime after run passes20/20; an isolated pre-change
snapshot still passes17/20 and retains all three recursive failures.
The new suite has120 independent checks per VM; current catalog expects
**7020 checks / 70 isolated runs**, preserving all6780 existing checks and752
mapped source assertions per evaluator. Final full/staged captures and extended
profiling are recorded in the follow-up, not retroactively inserted into any
failed historical run above. G1/G3/G4 policies and physical native exclusions
remain unchanged; no general tabling redesign or later parity phase is added.

Final-code benchmark passes20/20 at `expert-benchmark-YufAjN`; frozen unified
validation passes7020/7020 /70 runs at `expert-index-validation-A7CR42`.
All116 inventoried package/tool/runtime inputs remain SHA-identical across the
run; final query1748/5191ms and recursive16/24 693/3671ms reference,
509/3104ms compiled are bounded headless observations, not native certification.
See the follow-up's machine-readable evidence and final staged/repeated results.
The source-free105-file artifact passes582/582 checks and6/6 key workloads at
`expert-g2-stage-TBsGt6`; final-code query1262/4760ms and recursive16/24
533/2679ms reference,476/2703ms compiled provide an explicit second sample.
This is focused staged acceptance, not a new full7020 staged catalog run.
