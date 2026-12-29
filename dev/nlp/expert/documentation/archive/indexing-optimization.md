# Exact candidate indexing and structural attribution

2026-12-17. Follow-up to the scoped G2 optimization, not general tabling or
variant memoization. Only expert package/runtime and scoped maintainer tools
change. Existing source expectations, frozen family/reference vectors, G1/G3/G4
policies, runtime/compiler and evaluator/per-case budgets remain unchanged.

## Mechanisms and equivalence

### Rete cached pairs

Every positive beta update may build an **update-local** table:
exact input environment → exact alpha entry → first old provenance record.
Keys retain the old `equal?` equivalence, including ordered bindings/supports,
CF and the alpha entry's CF. A remembered failure is a record whose result is
`#f`, not a missing record. Duplicate structural keys retain the **first** record,
as the original `find` did. Input rows are selected once per token; old input
membership is checked once per selected row, and old alpha membership uses an
exact set. The token×alpha traversal, provenance records, discovery order,
successful/failed join counts, beta memory format and existing context signatures
are unchanged. No environments or independent supports are merged.

Tables are never published in beta/global memory. They are discarded on return
or ordinary unwind and rebuilt from the current old lists on the next update.
Structural keys borrow list/string identities only during synchronous known
pure matching: `expert-unify`, or the existing explicit pure symbol policy.
Unknown custom/noncompositional/alias matchers keep the legacy lookup and
membership lists. Opt-in is a contract, not validation of arbitrary callbacks.
No hash survives an alpha/input/context generation or a mutation between updates.
Public reset/rebuild remains G1's recovery, not a transaction.

Each old provenance/input/alpha list must have at most **65,536 entries** to use
the index. Above this staging bound, use the original path without new refusal,
answer cap or VM budget. Index memory is O(old provenance + old inputs + old alpha),
additional to existing retained provenance; no unbounded cross-update cache.
This is not an image-authority or physical native memory certification.

### Ordered rule/fact buckets

`expert-eval-query*` owns one ephemeral candidate scope across its recursive
search. Lazily build symbol buckets from the **exact** current rule/fact lists;
each entry retains its original candidate number. Merge the selected bucket
with all variable/non-symbol/nested/empty-symbol candidates in source order.
Never renumber rule/match indices or reorder agenda tie-breakers. Variable or
non-fixed query predicates and unknown matching policies use the full path.
Default `*expert-query-symbol-predicates?*` remains `#f`; only known structural
matching or an explicitly opted-in pure domain policy enables filtering.

Fact sources include live base + derived WM, or the current inference view,
including negative snapshot switches. Buckets do not prefilter time/CF or store
metadata: the same matching procedures read current CF/windows and attach the
same supports. Rule search is not replaced by WM-only lookup. Proof/classification
continues its explicit full-view fallback, so selected proofs do not silently lose
supports or use another fact source.

The scope tracks rule-list identity and inference/base/WM list identities.
Existing mutation hooks call `expert-reset-memo`, which also empties an active
candidate scope. Negative/domain scope switches already reset memo; identity
checks additionally force reconstruction on changed views. Nothing survives the
outer query or its ordinary failure. Legacy private depth/policy/view mutation
still requires the documented explicit memo reset; no new semantic memo key is
claimed. Arbitrary in-place mutation inside a supposedly pure matching callback
is outside the opt-in policy.

Sources larger than **4,096 entries** keep full matching. Merged buckets are
cached only for predicates present in the source, with at most **4,096 merged
entries total** per source index; otherwise merge locally without caching.
Thus absent predicates and repeated fallback candidates cannot grow staging
without bound. Scope storage is O(source entries), with no
cross-query retained index.

### Focused structural work, not canonicalization

- Hoist input-row hashing and old-token membership outside the alpha loop.
- Reuse the indexed current fact view instead of rebuilding the entire live
  base/WM list for each fixed-symbol subgoal.
- Normalize a successful Rete join's CF/support fields in **one filtering pass**
  instead of removing supports and then CF in two copying passes. Preserve
  binding order, duplicate-field behavior, and source aliases.
- Use one hash lookup with missing/found continuations for legacy memo lookup,
  rather than `contains?` followed by `ref`. Memo keys/results remain unchanged.
- Reuse exact final-result keys in `domain/goals.lisp` when at most4,096 keys
  contain only strings/symbols/booleans and the original value comparator is
  still installed. Keep the first **original** environment, exactly as the
  existing final domain dedup does. Numeric/nested keys, comparator overrides
  and larger lists retain the original full comparison. No numeric or structural
  canonicalization, intermediate dedup or new answer-selection policy.

Repeated walking and generic domain result dedup are measured but not blindly replaced.
Generalized tabling/variant memo redesign is explicitly postponed. Domain value
equality compares numeric values across exact/inexact representations; a default
structural hash table is not its substitute. Intermediate environment dedup
would erase alternate supports/proofs. No purity invocation-count promises are
made; these are matching operations, not per-candidate notifications.

## Profiling and controlled evidence

Before changes, the isolated port snapshot is
`/tmp/opencode/expert-index-before-em3G6V` with a full SHA inventory.
The first invocation omitted external `WDOS_ROOT` and refused before running;
its ENOENT is retained, not a benchmark sample. The explicit corrected command:

```sh
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/benchmark.mjs
```

passes **17/20**, exits1, at `/tmp/opencode/expert-benchmark-j98KiQ`.
Reference recursive16/24 hit the existing datum budget; compiled24 hits the
unchanged60s transcript deadline. Those failed before samples have no completed
recursive timing and are not rewritten as passes.

Initial fresh-VM attribution (both evaluators agree):

| Work | Recursive8 closure | Full-rule family query only |
| --- | ---: | ---: |
| Pair lookups | 1,648 | 0 |
| Legacy pair equality comparisons | 206,976 | 0 |
| Membership lookups / linear comparisons | 2,688 / 25,200 | 0 / 0 |
| Walk calls | 4,604 | 145,754 |
| Support additions / input environment cells | 44 / 172 | 4,080 / 89,430 |

Captures: `/tmp/opencode/expert-structural-profile-52TnEG` and
`/tmp/opencode/expert-structural-profile-xT7Xaa`. The latter resets after forward,
so the reported query counters are not cumulative forward work.
Extended profiling additionally counts public hash API calls, normalization
inputs and domain dedup comparisons. These counts are **not** all VM-internal
hash/equality operations or Lisp allocation bytes. Instrumentation can add
substantial overhead and is never a speed comparison or imported by production.

## Regression and validation commands

```sh
node dev/nlp/expert/run-phase6.mjs --suite indexing
node dev/nlp/run-expert-tests.mjs --suite indexing
node dev/nlp/expert/profile-indexing.mjs
node dev/nlp/expert/profile-indexing.mjs --workload g2-full-rule
node dev/nlp/expert/profile-indexing.mjs --snapshot /tmp/opencode/expert-index-before-em3G6V
node dev/nlp/expert/benchmark.mjs
node dev/nlp/expert/validate-indexing.mjs
node dev/nlp/expert/stage-g2.mjs
```

The new independent indexing suite has **120 checks per actual evaluator**:
indexed/full/custom-unifier paths; exact original bucket indices and ordering;
fixed/variable/nested/numeric/empty predicates (including retained legacy empty
symbol refusal); independent supports, failed joins and first-record aliases;
addition/retraction/reassertion/rule replacement; temporal/CF/current snapshot
views; recursive diamonds, aggregates, negation and selected proofs; staging-cap
fallback; single-pass field normalization; reached ordinary failures **after real
index construction**, parameter unwind and explicit reset/rebuild. No unreachable
or no-op injection boundary is marked covered. Existing G1/G2/G3/G4 and original
source tests remain registered and unchanged.
Final-distinct tests independently verify original first-environment/support
identity, strings/symbols/booleans, exact/inexact numeric equivalence, nested
numeric keys, text-versus-number distinction, comparator override and cap fallback.

Initial new-fixture mistakes (base order, exact/inexact CF comparisons, unsupported
two-list `map`/`symbol<?`, and the established empty-symbol legacy refusal) were
corrected in the **new** fixture only. No original expectation or engine
variable/unification semantics changed to fit it.

## Completed controlled benchmark and structural results

Final-code `node dev/nlp/expert/benchmark.mjs` passes **20/20**, status0/empty
stderr, at `/tmp/opencode/expert-benchmark-YufAjN`. Its `after-sha.json`
confirms all six recorded engine files and runtime/compiler/interpreter hashes
unchanged across the run. Runtime SHA remains
`e76b1ce568e1661fed8315a08c173372597dec9b89d1bc04fc58046ac7ec1a05`;
compiler `8719ccb178b37dafc2a5c2356b3d0a7b8b830398edcd3d137bf05ca59e1c53ae`;
interpreter `0bef98efa13f99471355583489f6ef911c58346c755e44522c8a87304a9461c8`.
These match the isolated before snapshot and its benchmark. No runtime was
edited by this work.

All20 before/after outcomes are retained below. Times are Lisp monotonic ms,
**not** whole-child/boot latency. Backward rows show first/warm query;
Rete rows show join/retraction/recursive/aggregate; G2 rows show forward+query
except backward-only. Setup/import and whole-child timings remain in raw captures.

| Workload | Reference before → final | Compiled before → final |
| --- | --- | --- |
| backward8 | 2/0 → 4/0 | 2/0 → 4/1 |
| backward16 | 5/0 → 14/1 | 5/0 → 8/0 |
| backward24 | 9/1 → 16/0 | 7/0 → 9/1 |
| Rete8 | 8/5/75/4 → 13/11/63/5 | 9/4/46/6 → 10/5/38/12 |
| Rete16 | 21/38/**budget failure**/5 → 32/27/**693**/7 | 13/22/4493/10 → 14/12/**509**/14 |
| Rete24 | 25/167/**budget failure**/6 → 38/34/**3671**/11 | 16/108/**60s failure**/not reached → 19/28/**3104**/14 |
| G2 backward110 | 424 → 436 | 515 → 457 |
| G2 forward110 control | 2755+26 → 3394+39 | 3497+32 → 4034+36 |
| G2 fact-only110 control | 2673+36 → 3456+45 | 3499+37 → 3594+37 |
| G2 full-rule110 | 2740+3271 → 3494+**1748** | 3395+5306 → 3768+**5191** |

Reference aggregate datums can execute after a failed recursive datum; those
before aggregate timings do **not** turn the failed workload into a pass.
There is no invented completed before recursive16/24 reference or compiled24
timing. The retained final question still re-proves all rules and returns110
distinct pairs, not a fact-only replacement.

Two earlier **intermediate** 20/20 runs are retained at
`expert-benchmark-NJkw73` and `expert-benchmark-xVOPS1`, before the final scalar
dedup addition. They measured recursive16/24 at579/2780 and546/2813ms reference,
490/2919 and488/2708ms compiled; full-rule query1411/1421ms reference,
4726/4544ms compiled. These are not relabeled final-code distributions.
Timing variation and the slower small/control rows are explicit; neither host
load/thermals nor statistical significance was independently controlled.

Final-code whole-child walls: reference full-rule6278ms, recursive24 4222ms;
compiled full-rule15746ms, recursive24 10063ms. RSS is OS process **high-water**
KiB including workers/compiler: final reference range115892–252116,
compiled355988–381812; full-rule252116/381812, recursive24 246196/379304.
Completing more retained graph work can cost more RSS than a failed before run.
No forced GC, Lisp allocation-byte measurement or universal memory guarantee.

Extended fresh-VM profile captures (both VMs agree on counters):

| Counter | Before | Indexed final |
| --- | ---: | ---: |
| Recursive8 pair lookups | 1648 | 1648 |
| **Legacy linear** pair comparisons | 206976 | 0 |
| Membership lookups / **linear** comparisons | 2688 /25200 | 1400 /0 |
| Public hash-default reads/writes/contains (recursive8) | 3956/72/892 | 8342/1704/2236 |
| Joined normalizations / input env cells | 44/172 | 44/172, one filtering pass |
| Full-rule walk calls | 145754 | 148685 |
| Full-rule support additions / input env cells | 4080/89430 | 4080/89430 |
| Final domain dedup input count | 1100 | 1100 |
| Final domain dedup value-comparison calls | 132650 | 0 on exact scalar path |
| Public hash-default reads/writes/contains (full-rule) | 12720/10961/10961 | 14026/11433/2084 |

Captures: original recursive8 `expert-structural-profile-PtvIfa`, indexed
`expert-structural-profile-m9L4s6`, original query `expert-structural-profile-XXsmww`,
final query `expert-structural-profile-NGFxGH`. Each lives under `/tmp/opencode/`;
extended captures include source/runtime/profile SHA metadata and unchanged
after inventories. The test-only equality wrapper is explicitly recognized as
the exact original comparator so profiling does not accidentally force the
unknown-comparator fallback. Real unknown overrides still fall back.

Zero **legacy** comparison counters do not mean zero internal hash/equality work:
hash lookup replaces linear scans. Input env-cell counters describe operation
inputs, not actual allocated bytes. Rete normalization no longer calls the old
support-copy helper, but still preserves all44 joins and their exact fields.
Extra rule-predicate walking raises the query walk count by2931; no walking
speedup is fabricated. Generic walking/numeric/nested dedup and variant tabling
remain deferred because changing them safely needs another equivalence argument.

Final optional G2 diagnostics at `expert-benchmark-2YU6n2` pass2/2 and report
query-only10961calls/zero hits, **2930 rule candidates** (before52758),
2930freshenings,44060full fact attempts,4080metadata reads, zero visited rejects
and memo0 after domain cleanup. Forward is reported and reset first; its retained
2462 Rete joins are not query work. Diagnostic query1518/4718ms is not an
uninstrumented speed comparison.

The three retained recursive16/24 performance failures are now closed **for
these exact benchmark controls in both evaluators**, not for arbitrary
recursive/cyclic questions, general Prolog, physical hardware or later parity.
Full-catalog and source-free staged acceptance are recorded after their explicit
validation completes; they are not inferred from20/20 benchmark success.

## Final frozen unified acceptance

`node dev/nlp/expert/validate-indexing.mjs` runs the unchanged actual unified
catalog once, without retries, and passes **7020/7020 /70 isolated runs** at
`/tmp/opencode/expert-index-validation-A7CR42`, status0/empty stderr,
wall417234ms. Before/after SHA inventories verify all116 package/tool/runtime
inputs unchanged across the run. This preserves all6780 previous checks and
all752 mapped source assertions per VM:3481 Lisp checks per VM +16 real
headless console checks per VM +compiled CLI14/G3failure12.
G1 remains672/672 per VM, G4 remains960/960, G2 remains50+121, and the new
indexing suite is120/120 per VM. All frozen family/Pharo/source/G4 contracts
remain unchanged. No original source generator or expectation was rewritten.

The earlier focused `run-phase3.mjs` separately passes295/295 per VM, including
all124 original private Rete assertions. The final unified run repeats that
source suite and all other original phase suites against the final code.
The [machine-readable evidence](indexing-evidence.json) records commands,
source/runtime SHAs, exact captures, counts, timings and explicit limitations.

## Source-free artifact and repeated final-code samples

`node dev/nlp/expert/stage-g2.mjs` passes **582/582 checks and6/6 full-rule/
recursive workloads**, status0/empty stderr, at
`/tmp/opencode/expert-g2-stage-TBsGt6` (105 SHA-inventoried files).
Its actual both-VM suites are regression50 +family121 +indexing120 =291 per VM.
The artifact uses only its package/tools/fixtures and external `WDOS_ROOT`,
not Git/source siblings, personal init/images, peers or network. This is
**focused** source-free staging, not a new full7020-check staged run.
The original full/staged failures and earlier successes remain unchanged.

Three separate staged benchmark captures pass2/2 each, all with unchanged
engine/runtime SHA before/after:

| Stage capture | Reference phases ms | Compiled phases ms |
| --- | --- | --- |
| Full-rule `expert-benchmark-Z3KmXO` | load453/forward2594/query**1262** | load144/forward3462/query**4760** |
| Rete16 `expert-benchmark-ll9L1R` | setup1/join21/retract14/recursive**533**/aggregate5 | 1/11/15/**476**/9 |
| Rete24 `expert-benchmark-TCGdzF` | setup1/join23/retract24/recursive**2679**/aggregate8 | 1/15/24/**2703**/10 |

Final-code two-sample query ranges (full20 run +staged repeat):
full-rule1262–1748ms reference /4760–5191ms compiled;
recursive16 533–693 /476–509; recursive24 2679–3671 /2703–3104.
Two samples are not statistical significance or a universal/native latency
promise. Stage full-rule whole-child walls4679/14587ms, RSS251540/384216KiB;
recursive24 walls3074/8708ms, RSS245952/376004KiB. These still include
host/compiler/worker cost, not Lisp allocation.

Final static checks pass: all68 package Lisp files +one diagnostic read by the
actual wdos reader; seven Node tools pass syntax; seven invalid selector
cases refuse before running any VM; scoped whitespace passes.
The final postcheck also verifies all116 frozen inputs still unchanged and
all105 staged manifest files still match their recorded SHA.

**Outcome:** all authorized indexing recommendations have implemented,
bounded mechanisms and measured structural reductions; the retained20 workloads
and recursive16/24 gates pass without changed budgets. G1/G3/G4 remain their
existing scoped contracts, not transactions/durable saves/universal rounding.
General tabling/variant memo redesign, generic numeric/nested result-dedup
redesign, arbitrary recursive scaling and physical native performance remain
explicitly deferred or unverified. No Git staging/commit, original-source/runtime/
compiler edit, bootstrap, network or personal-host operation occurred.
