# G2 — full-rule post-forward query optimization

**Closed2026-12-17 for the retained110-pair full-rule contract.** Scope is the
full-family query, not general Prolog tabling
or every recursive workload. Runtime/compiler and evaluator/per-case limits are
unchanged. Frozen inputs, original expected outputs and G1/G3/G4 decisions remain
unchanged.

Unified validation passes6780/6780 across68 runs; focused source-free staged
validation passes342/342 and the full-rule benchmark in both actual evaluators.
Broader recursive/performance and native-host gates remain explicitly separate.

**Subsequent follow-up:** [indexing-optimization.md](indexing-optimization.md)
adds measured bounded exact Rete pair indexing and ordered query-local
rule/fact buckets. Its first same-runtime controlled run passes20/20.
The no-index mechanism and17/20 captures described below remain historical G2
evidence, not silently rewritten current implementation claims. General
tabling/variant memoization is still explicitly postponed.
The optional current `before-g2` selector overlays all six recorded committed
port modules, excluding the later forward/result indexes as well. The original
three-module before-G2 captures below remain historical, unchanged evidence;
ordinary/source-free current runs never require that optional Git selector.

## Diagnosis and mechanism

The original full-rule fixture fails in both VMs (historical baseline in
`dev/nlp/expert/phase6-baseline.json`). Initial reference diagnostics were
**cumulative forward + query**, not query-only: 7903 calls, 24 memo hits,
7879 misses, 28152 freshenings, zero visited rejects. Those incomplete counters
do not establish a safe variant-table equivalence.

Instead of merging environments, `backward-chaining.lisp` now:

1. Tests a **fixed symbol rule-head predicate** with the selected unifier before
   freshening the whole rule. A rejected predicate cannot acquire a caller
   variable. Variable/nested/non-symbol/empty-symbol predicates and unknown unifiers keep the original freshening
   path. Surviving rules retain their original rule indices and match indices.
2. Rejects incompatible **fixed symbol fact predicates** before full unification
   for the known structural unifier and the domain's explicit pure symbol-matching
   policy. Variable/non-symbol/empty-symbol predicates and unknown unifiers keep full matching.
3. Reads fact CF/window metadata only after subject/predicate/object unification
   succeeds. Matching facts still receive exactly the original CF and support.

`*expert-query-symbol-predicates?*` is an optional scoped matching-policy assertion,
default `#f`. Only the existing domain question/forward wrappers opt in; their
unifier compares fixed symbols by identity. Custom unifiers must not opt in unless
they satisfy that contract. Unknown custom unifiers are tested with an alias
predicate that matches a different symbol and a noncompositional whole-head
matcher, proving both fact and rule fallbacks remain active. An empty-symbol
legacy predicate also keeps its original fact-only matching path.
Unifiers/metadata accessors are pure matching/query procedures, not per-candidate
notification hooks; invocation counts are intentionally reduced.

No result cache, variant memo, fact-view index, tabling, WM-only lookup, rule
removal, intermediate deduplication, answer cap or query-limit change was added.
Every fact still comes from the current fact view in its original order, and
every compatible rule is re-proved. Alternate bindings/supports, agenda sorting,
negative/temporal semantics and proof selection therefore remain separate paths.
Irrelevant rules no longer consume fresh-name counters; internal numeric suffixes
are not stable identity, but variable origins and within-proof links remain intact.

### Freshness and limitations

There is no new persistent state to invalidate. Fact/rule mutation hooks, domain
calendar/view/policy entry/exit resets and forward lifecycle are unchanged.
Legacy memo still keys **full pattern/env/time**: direct private depth/view/policy
changes require explicit `expert-reset-memo`, as documented before this work.
This optimization does not promise a repaired general legacy cache or complete
left recursion. Tests reset before/after those private changes and demonstrate
that a depth-pruned answer is not reused by the following restored-context query.
Domain public queries perform those scope resets automatically.

## Independent regression fixtures

```sh
node dev/nlp/expert/run-phase6.mjs --suite g2-regression
node dev/nlp/expert/run-phase6.mjs --suite g2-family
node dev/nlp/run-expert-tests.mjs --suite g2-regression
node dev/nlp/run-expert-tests.mjs --suite g2-family
node dev/nlp/expert/benchmark.mjs --workload g2-full-rule
node dev/nlp/expert/benchmark.mjs --workload g2-full-rule --diagnostics on
node dev/nlp/expert/benchmark.mjs --workload g2-full-rule --implementation before-g2
node dev/nlp/expert/stage-g2.mjs
```

`test-g2-regression.lisp` passes **50/50 in each actual evaluator**. Independent
oracles cover multi-variable stable order, duplicate bindings with distinct
supports, two retained justifications and their withdrawal, selected proofs,
diamond/recursive/cyclic domain rules, nested count/sum, negative/inconclusive
CF, half-open windows, fact additions/retractions, rule replacement/removal,
numeric matching policy, fixed/variable predicates, explicit legacy depth/view
reset and calendar/inclusive domain-view changes. Bounded test-only wrappers
also prove one freshening and one CF read for small independently specified
workloads. No expected output is generated from the optimized engine.

`test-g2-family.lisp` passes **121/121 in each actual evaluator**. The runner
loads all **54 facts / 18 rules / 50 schema entries**, then runs explicit forward
at **2026-12-16** in another datum. The final datum queries
`shares-age-group-with(?x,?y)` with all original rules retained. Ten independently
named adults yield 90 ordered unequal pairs; five children yield 20. Every pair
is individually checked, plus exact total/distinct count110, CF1, selected proof,
authored/rule/WM identity and memo cleanup. Forward retains250 derived facts.

## Retained timing evidence

Each benchmark uses a fresh child/actual Machine, separating load, forward and
query datums. Parent90s/1MiB and compiled transcript60s remain unchanged; the
reference's production per-datum limit is not widened. Failure exits nonzero.
RSS is **host process high-water**, including worker/compiler, not Lisp allocation.
No forced GC; instrumented numbers are not uninstrumented timings.

| Capture | Reference query | Compiled query |
| --- | ---: | ---: |
| Original baseline `expert-benchmark-nB84iA` | datum-budget failure | transcript60s failure |
| Predicate-before-freshening + lazy CF only, `expert-benchmark-4WjW1n` | datum-budget failure | 9381ms |
| Additional fixed-symbol fact rejection, `expert-benchmark-runHvH` | 3043ms | 5451ms |

The intermediate failure is retained, not relabeled as success. Its query-only
reference diagnostics at `expert-benchmark-j7InqM` reach8565 calls, zero hits,
2521 freshenings before interruption; this is not the earlier cumulative capture.
The final successful uninstrumented sample has forward2656/3363ms,
whole-child6522/14899ms and RSS253556/386780KiB (reference/compiled).
The separate instrumented successful sample at `expert-benchmark-yidXkP` is not
used as a speed comparison. Additional metadata/samples and remaining recursive
gates are recorded in Phase6 and the G2 evidence JSON.

Completion of this exact workload is not performance certification for all
full-family questions, larger recursive Rete closures, physical browser/Tauri
presentation or later Phase7+ parity.

The sequential20-workload run passes17 and returns1: reference recursive
Rete16/24 still hit the datum budget, compiled16 completes4579ms, compiled24
still misses transcript60s. These are separate retained failures. Inspection
finds a remaining shared cost in
`%expert-forward-internal-rete-find-beta-pair`: a linear `find` through old pair
provenance inside the token×alpha traversal. Join reuse does not eliminate that
lookup work. No quantified attribution or forward-engine optimization is claimed;
a future exact-input/alpha index needs its own support/CF/context/alias/recovery
validation, rather than canonicalizing away tokens or widening limits.

`stage-g2.mjs` copies only the package and listed host tools/evidence into a new
SHA-inventoried directory, then runs both selected G2 suites and the exact
full-rule benchmark from that directory with external `WDOS_ROOT`. No original
source, Git checkout, personal init/image, peer model or network is required.
It is focused staged validation, not a new claim of full-catalog staged acceptance.
The optional `before-g2` selector reads committed Phase4 **port** blobs only
(`4086950`) into a fresh memory VM to compare on the same runtime; it is not
available/required in the source-free staged artifact.

The explicit same-runtime before-G2 capture at
`/tmp/opencode/expert-benchmark-AdmLdT` returns1, **0/2** workloads pass:
reference has load418ms/forward4080ms then a query datum-budget failure;
compiled has load146ms/forward7210ms then misses the transcript60s deadline.
Walls9900/60140ms and RSS253992/373888KiB are host observations. Both use the
same runtime/compiler/interpreter hashes as the successful optimized samples,
so the historical different-runtime baseline is not the only before evidence.
There is no completed or invented before-query timing.

The source-free staged command **passes342/342 checks and2/2 full-rule
workloads**, at `/tmp/opencode/expert-g2-stage-hI8zUt` (99 SHA-inventoried files).
Its exact benchmark at `/tmp/opencode/expert-benchmark-rxwVj8` measures
**3069ms reference / 5138ms compiled** for all110 pairs; forward2618/3192ms,
walls6451/14272ms and host RSS251184/380428KiB. Runtime hashes match the explicit
same-runtime before-G2 failures. This sample uses the final fixed-symbol
classifier, including empty/noncompositional/unknown-policy fallbacks.

The final optional counter run at `/tmp/opencode/expert-benchmark-OubVoV`
passes2/2. Each VM reports query-only10961calls/zero hits,52758rule candidates
but2930freshenings,44060full fact attempts and4080metadata reads, zero visited
rejections and memo0 after normal domain cleanup. Timing3277/5872ms is
instrumented, not an uninstrumented speed comparison. Forward counters were
reset before the query;2462 Rete joins are retained forward state, not query work.
No completed pre-optimization query counters are invented.

The final source-frozen full command `node dev/nlp/run-expert-tests.mjs`
again passes**6780/6780 / 68 isolated runs**, status0/empty stderr, at
`/tmp/opencode/expert-g2-final-1bnK5j` (390566ms whole catalog).
Before/after SHA-256 inventories verify all80 functional inputs (package Lisp/KB
and seven changed host tools) and runtime/compiler/interpreter hashes unchanged.
All752 mapped source assertions per VM and all6438 preexisting checks remain.
The earlier explicit passing rerun and the initial failed console-readiness
attempt remain separately recorded, never automatic retries or relabeled passes.
