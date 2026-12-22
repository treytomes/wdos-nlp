# Expert: actionable gaps and closure evidence

Current follow-ups are consolidated in [remaining-work.md](remaining-work.md);
the [user manual](../../../docs/expert/README.md) teaches current behavior.
This file retains historical observations and scoped closures, not reopened
G1–G4 tasks. Referenced completed documents are in the maintainer archive.

Recorded **2026-12-16**, after Phase 3; Phase 4 G3 evidence added below.
G1 is closed for its ordinary-error reset/rebuild contract on 2026-12-17;
G3's supported failure contract and G4's approved bounded rounding policy are
also closed on 2026-12-17. G2's retained 110-pair full-rule workload now
completes in both VMs after a narrow matching optimization. The later bounded
indexing follow-up also closes the exact recursive16/24 benchmark gates;
arbitrary larger/recursive performance remains separate engineering work, not
desired semantics or reasons to widen production VM limits. These closures are
scoped; phase completion does not imply stronger guarantees. Record subsequent evidence here, including
runtime revision/dirty status, evaluator, workload, commands, limits and results.

Phase 5's finite family walkthrough deliberately queries/proves **before** full
forward closure and reports retained counts afterwards. Its passing application,
CLI and synthetic console checks do not close G1/G2/G3/G4, certify interrupted
process cleanup, or make fresh saves atomic/durable. Application command errors
warn about partial state/output; repeat entry is the same singleton global KB.
An initially combined Phase 5 backward/proof/full-forward example exceeded the
reference per-datum time budget on a rerun. The final walkthrough uses two
separate explicit guarded entries. That budget observation is **not** G2's
missing exact post-forward backward-search reproduction or an optimization.

## G1 — Inference failure is not a transaction

**Closed 2026-12-17 within the chosen recovery contract.** See
[g1-recovery.md](../../../dev/nlp/expert/documentation/archive/g1-recovery.md): 28 reached mutation-family/partial-publication
boundaries, **672/672 per actual evaluator**, control-state/index comparisons,
idempotent rebuild and retained cost evidence. The older 33-check recovery suite
and its independent expected closure/external-effect witnesses remain intact.
No transaction or forced-termination recovery is promised.

**Phase 6 decision:** retain the partial-state API; use the existing explicit
`expert-reset-derived-state` + rebuild after repairing/removing the failing
trusted callback. New actual both-VM `phase6-recovery` witnesses cover errors
after derived recomputation, notification and activation/index reconciliation,
independent expected closure/CF/justifications and a separately initialized
control. External callback effects survive. See `phase-6.md` for mutation/alias
inventory and journal/staging/isolated-VM tradeoffs. No default transactional
change or every-allocation/forced-termination guarantee is offered.

**Observed:** normal scope cleanup restores temporary views/parameters/memo,
not all mutations. Adapter/positive-limit errors can retain partial working
memory/activation records. Negation divergence clears derived state, rather than
restoring its pre-run graph. Base facts/rules are not generally rolled back.

**Existing witnesses:**

```sh
node dev/nlp/expert/run-phase3.mjs --suite forward-migration
node dev/nlp/expert/run-phase3.mjs --suite domain-forward
```

See `ordinary-positive-limit-error-is-not-rollback`,
`negation-cycle-clears-derived-not-base-or-rules`,
`negation-round-limit-clears-not-restores` in `test/test-forward-migration.lisp`,
and `adapter-error-restores-nested-snapshot-and-rules` in
`test/test-domain-forward.lisp`. They deliberately lower library round limits;
they do not increase VM budgets. Exact state guarantees are in `phase-3.md`.

**Follow-up (inference lifecycle design; after Phase 4, before stronger session guarantees):**
- [x] Decide whether to preserve the current documented recovery contract, provide
  an opt-in transactional API, or make normal inference transactional. Explicit
  approval is needed for a behavior/API change.
- [x] Inventory all owned mutable state: working memory, CF/recency/interval
  tables, activation/support indexes, Rete memories/pairs, pending dirty/retracted
  facts, memo and scoped matching/calendar policy. A shallow WM copy is insufficient.
- [x] Compare bounded staging-and-swap, journaled rollback and isolated-VM execution.
  Include listener effects, mutable alias identity, allocations and failure during
  restoration; arbitrary external callback effects cannot be rolled back by copying.
- [x] Inject ordinary failures across the owned mutation-family boundaries,
  including partial record/index/CF/window publication, and verify repaired
  reset/rebuild equals an independently initialized control session.
  Scope/exclusions and advanced overlapping-base recency are explicit in
  `g1-recovery.md`; this is not every-allocation rollback.

**Close when:** the chosen API has explicit before/after guarantees, both-VM
failure/recovery fixtures and bounded cost evidence. If retaining partial state,
provide a documented tested reset/rebuild path; do not claim rollback.

## G2 — Retained full-rule post-forward query (scoped closure)

**Closed 2026-12-17 for the retained110-pair contract:** the exact post-forward full-rule workload passes
in both actual evaluators under unchanged production limits. See
[g2-optimization.md](../../../dev/nlp/expert/documentation/archive/g2-optimization.md) for mechanism, scoped freshness contract,
independent 50+121 checks per VM,6780/6780 unified validation and342/342 focused
staged checks, plus retained before/intermediate/after captures.
No variant-table merging, WM-only shortcut or source/rule removal was applied.
This does not certify every combined query or the remaining larger recursive
Rete gates. The original failing observations below remain historical.

Same-current-runtime pre-G2 execution still fails both budgets; the source-free
current staged query completes110pairs in3069ms reference/5138ms compiled.
No runtime/compiler edits or limit changes were made. Host RSS is recorded, not
claimed as Lisp allocation. At that G2 checkpoint sequential performance was
17/20, exit1: reference recursive Rete16/24 and compiled24 remained open.

**Later exact-indexing follow-up:** [indexing-optimization.md](../../../dev/nlp/expert/documentation/archive/indexing-optimization.md)
retains that17/20 baseline on the same runtime, profiles linear pair/membership
costs, and adds bounded update-local Rete lookup plus query-local ordered
predicate buckets. Both first and final follow-up benchmarks pass20/20, including
these three recursive gates. Frozen full validation passes7020/7020 /70 runs,
preserving all6780 prior checks and752 source assertions per VM. Focused
source-free staging passes582/582 and six key workloads, with final-code timing
repetitions; this does
not widen the original G2 contract, close arbitrary recursive questions or
implement postponed general tabling.

**Phase 6 new retained fixture (not the missing historical command):**
`node dev/nlp/expert/benchmark.mjs --workload g2-full-rule`.
It loads the unchanged family, explicitly runs full forward at 2026-12-16,
then asks `shares-age-group-with(?x,?y)` in a separate datum. Independent
expected set is 110 ordered distinct within-age-group pairs. Fresh backward,
forward retained-fact, and post-forward fact-only controls are separate named
workloads. The reference full-rule workload hits its unchanged datum time
budget; compiled execution also lacks completion at its unchanged60s transcript
deadline. These are failures, not expected timeout passes or compiled-only
support. Exact benchmark/
diagnostic commands and subsequent evaluator results are in `phase-6.md`.
No production caching/query policy or engine optimization changed in that baseline.

**Observed:** unrestricted all-rule backward re-proving over the populated
54-fact/18-rule frozen family exceeded the reference datum budget during Phase 3.
Full-family forward and finite backward/forward coexistence pass. This is not
proof that every combined query fails, nor a semantic rule that it should fail.

**Passing control:**

```sh
node dev/nlp/expert/run-phase3.mjs --suite forward-family
node dev/nlp/expert/run-phase2b.mjs
```

**Evidence gap:** the failing exploratory command/query and complete diagnostics
were not retained as a standalone fixture. Do not invent an exact reproduction
or treat this report as a measured benchmark.

**Follow-up (Phase 6):**
- [x] Capture a finite isolated reproducer: exact parsed domain, fixed as-of date,
  query sequence, pre/post-forward state, reference deadline/error and compiled
  result. Retain explicit failing evidence without making timeouts expected passes.
- [x] Compare cold backward-only, forward-only, post-forward fact-only lookup and
  post-forward full rule search using independently established answer sets.
  Measure queries separately; a single large loaded datum obscures the cause.
- [x] Instrument repeated subgoals, variant/memo keys, visited guards, dedup,
  rule freshening and adapter work. Bound diagnostic output and keep it off by default.
- [x] Investigate avoiding redundant re-proving, safe query-view caching/tabling
  and adapter delta work without losing alternate supports, negative/temporal
  semantics, stable ordering or freshness after mutation.
- [x] Add correctness/recovery cases for additions, retractions, rule/date/policy
  changes and proof selection. Do not serve stale or depth-pruned memo entries.

**Close when:** the captured workload completes correctly under unchanged
production budgets in the claimed evaluators, with reproducible time/allocation
evidence and regressions. If only compiled execution is viable, explicitly scope
support and provide a tested reference refusal/alternative instead of universal parity.

## G3 — Domain commit hooks and forced termination are not rollback-safe

**Closed within the supported failure contract on 2026-12-17.** See
[g3-failures.md](../../../dev/nlp/expert/documentation/archive/g3-failures.md): original 51/9 checks per VM plus 12 real compiled
CLI cases for ordinary errors and readiness-triggered SIGINT/SIGTERM/SIGKILL/
deadline cancellation. Existing files remain unchanged; partial failed-save
output is observed and explicitly allowed. No atomic/durable publication,
external-effect rollback or untested native-host guarantees are inferred.

**Current guarantee:** document/schema/consistency errors refuse before domain
installation and preserve active state. Arbitrary user hooks failing during
installation can leave a partial commit. CLI signals/timeouts/native traps may
destroy the VM without Lisp cleanup. These differ from ordinary condition unwinding.

**Follow-up (Phase 4 storage work; Phase 8 session lifecycle):**
- [x] Inventory installer mutation/hook boundaries; add a retained failing-hook
  fixture and control-session comparison in both VMs.
- [x] Define callback authority/effect policy and staging/commit notifications.
  State which effects can be undone and which hooks must be trusted or disallowed.
- [x] For saves, distinguish per-file replacement from three-file domain atomicity;
  preserve old files on supported failures, or document/test fresh-directory
  publication and partial-output cleanup without deleting unrelated files.
- [x] Test interruption separately in disposable Linux compiled CLI hosts.
  SIGINT/SIGTERM/SIGKILL/deadline cases pass after real partial-output readiness.
  Native traps/power loss/physical Tauri remain explicit exclusions. Never infer OS durability
  from `dynamic-wind`, a memory provider, or headless condition tests.

**Close when:** installation and persistence each have explicit tested guarantees
for their supported failure classes; impossible external/forced-termination rollback
remains a named limitation, not an unqualified promise.

**Phase 4 supported-storage evidence (not closure of forced termination):**

```sh
node dev/nlp/expert/run-phase4.mjs --suite phase4-storage
node dev/nlp/expert/run-phase4.mjs --suite phase4-provider
```

Both actual VMs pass storage **51/51** and provider **9/9**, under unchanged
90s/1MiB child limits and upstream execution budgets. See
`test/test-phase4-storage.lisp`: `prevalidate-versus-failing-commit-hook` keeps
old identities and zero external effects on late validation failure, then
retains exactly the first new base fact/claim and hook effect on commit failure.
The old rule list survives until rule installation; reset/reload is the control.
`cleanup-does-not-discard-unowned-callback-effects` leaves the foreign file and
nonempty directory, rather than recursively deleting a callback's side effect.

The provider runner mounts a real disposable MemoryProvider that returns
`noSpace` for facts writes: schema has already written, publication refuses,
owned fresh-tree cleanup succeeds, and all provider handles close on ordinary
unwind. A direct component failure leaves an empty new file: per-file direct
write is not transactional. `/etc` refuses and fresh `/home`/`/tmp` succeed.
Canonical save only writes a **fresh directory**, never overwrites existing
domains, and prevalidates all three outputs. Three writes still are not atomic
publication; cleanup is best effort. No OS fsync/rename guarantees were verified.
Legacy save remains direct-write. Full details are in `phase-4.md`.

G3's installation/ordinary-storage tasks and tested Linux CLI cancellation are
addressed with explicit guarantees, not made transactional. Native traps,
physical Tauri/browser interruption, power-loss durability and arbitrary external
callback rollback are excluded; Phase 8 must retain those limitations.
The Phase 4 evidence alone did not close G1; its later scoped closure is above.
G2's later exact-workload evidence is above; G4's later scoped closure is below. The finite Phase 4 forward/proof case is not G2's
missing exact full-family exploratory reproduction.

## G4 — Full reference rounding parity is unverified

**Closed for approved bounded policy G4-D1 on 2026-12-17.** The owner accepted
integral -12..12, half-away ties and no value rather than fractional truncation,
wider precision or NaN. `g4-reference.md` records 960 passing query/forward/proof
checks per VM; [migration history](../../../dev/nlp/expert/documentation/archive/migration-history.md#g4-d1--approved-bounded-rounding-policy-2026-12-17)
preserves rationale, rejected alternative and revisit triggers.
Full unbounded/cross-host parity is explicitly outside the contract.

**Reference evidence established 2026-12-17.** `g4-reference.md` and
`dev/nlp/expert/g4-reference.json` contain 40 independent vectors from pinned
micro-expert code and a SHA-pinned installed MiniScript 2 C++ binary. Both actual
wdos value adapters match 32; eight explicit precision-bound/policy differences
remain. No runtime rounding behavior or limits changed.

**Current deliberate policy:** half-away ties, integral precision `-12..12`;
unsupported precision has no value. Shipped conversion rules pass. Supplemental
C++ source inspection is not a pinned MiniScript runtime oracle. See `phase-2b.md`.

**Follow-up (Phase 7 parity evidence):**
- [x] Capture independent vectors in an already available pinned reference runtime:
  positive/negative half ties, binary floating boundaries, negative/fractional/
  extreme precision and unresolved/nonnumeric/zero-divisor expressions.
  The actual C++ build, source/runtime hashes and precision-preserving encoding
  are recorded; other platforms and signed-zero parity are not inferred.
- [x] Decide which differences to preserve as bounded hardening and which require
  a separately selected compatibility policy; keep the existing policy stable.
- [x] Add independent vectors and explicit tolerances to both-VM domain/forward/
  proof tests without generating expectations from our own evaluator.

**Close when:** the supported compatibility surface has independent vectors and
documented intentional deviations. Do not call a bounded policy universal host parity.
