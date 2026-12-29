# G1 closure: ordinary inference failure and explicit recovery

**Closed 2026-12-17 for the existing nontransactional recovery contract.**
No engine API, default mutation behavior or VM budget was changed.
This does not add rollback, crash durability or recovery from arbitrary external
effects. G2–G4 are independent.

## Supported recovery

1. Stop the failing operation and repair/remove the trusted callback or adapter.
   Restore any deliberately changed matching/calendar policy.
2. Call `expert-reset-derived-state`.
3. Explicitly rebuild with `expert-run-inference`, or the domain wrapper with
   the same explicit as-of date.
4. Reacquire derived lists/tables/justifications rather than using stale aliases.

The rebuild uses retained authored facts/rules, not the previous derived graph.
Reset clears owned working memory, derived windows, activation records, both
indexes, alpha/beta memories, dirty/retracted queues and memo, and restores base
CFs. Registered callbacks must be repaired **before** reset because reset also
notifies them. An unknown/native/forced-termination failure requires a fresh VM
and explicit authored-data reload; unsaved data is not guaranteed recoverable.

## Added coverage

`test/test-g1-recovery.lisp` registers 28 separate finite tests, with 24 checks
each (**672 checks per evaluator**). Injection is test-only: bindings are repaired
by `dynamic-wind` before recovery, and a reached-error flag is mandatory.
The test uses real engine functions, not a replacement inference implementation.

| Mutation family | Injection boundary |
| --- | --- |
| Network | After compiling nodes/compiled-rule marker and clearing memories |
| Alpha memories | After first publication; after real addition-driven refresh |
| Beta memories | After join-counter update; after remembered results publication |
| Records/indexes | After full reconciliation, first index membership, one indexed record, and index rebuild |
| Partial records/indexes | After record-list replacement but before index rebuild; after indexes but before affected-head recomputation |
| Derived CF/recency | After CF/touch operations; between CF write and recency update |
| Working memory/windows | After retention/window operations; between WM publication and interval update |
| Derived reconciliation | After real affected-head recomputation |
| Dirty queue | After direct retraction-path dirty marking (registered listeners retain captured procedures) |
| Support withdrawal | After records/index withdrawal; after draining pending retractions |
| Retirement | After working-memory removal, CF deletion, and interval/recency retirement |
| Base restoration/pruning | After restoring an overlapping base CF; after threshold-driven removal |
| Memo/snapshot | After real adapter memo insertion; after a negation round updates the snapshot |

Workloads cover initial inference, addition to an existing closure, base retraction,
removal of all derived supports for an overlapping base claim, and a rule-CF
change that prunes derived facts. The fixture contains temporal facts, weighted
CFs, multiple justifications, an overlapping base/derived claim, joins and a real
backward built-in adapter.

For every injected failure the tests verify:
- Outer view/snapshot identity and authored fact/rule aliases survive.
- Base CFs and authored temporal metadata are unchanged.
- Reset empties each owned derived store/index/cache/queue and restores base CFs.
- Rebuilt records have valid support facts, and both index memberships agree
  with an independently assembled relation over records.
- The recovered semantic closure, CFs, windows, records and indexes equal a
  separately seeded control; a repeated inference call is idempotent.

Absolute assertion-clock/derived recency is **not** rollback state. An overlapping
base/derived claim is touched by inference too; its recency can advance after a
failure and rebuild. The tests check that it remains monotone/in range, while
pure-base timestamps agree with the control. This was observed by the new tests,
not hidden by altering the engine. Existing independent expected-closure and
external-effect/alias witnesses remain in `test-phase6-recovery.lisp` (33 checks).

## Validation and cost evidence

From the lisp-wdos root:

```sh
node dev/nlp/expert/run-phase6.mjs --suite g1-recovery
node dev/nlp/expert/run-phase6.mjs --suite phase6-recovery
node dev/nlp/run-expert-tests.mjs --suite g1-recovery
```

Actual reference and compiled evaluators each pass **672/672**. The unified
catalog includes the new suite and rejects incorrect/missing/zero summaries.
`dev/nlp/expert/g1-recovery-evidence.json` retains the focused command/status and
cost observations.

Recorded single-run observations:

| Measurement | Reference | Compiled |
| --- | ---: | ---: |
| Whole VM/import/suite wall ms | 648 | 5607 |
| Process RSS high-water KiB | 112832 | 296536 |
| 28 reset/rebuild/check/rerun/control blocks, sum ms | 333 | 389 |
| Block min–max ms | 6–25 | 7–28 |

Block timings include assertions and independently initialized controls, not
reset-only timings; RSS includes runtime/worker/compilation and is not Lisp
allocation. These are one-sample bounded-workload observations, not a scaling or
OS latency promise. Existing 90s/1MiB runner and production evaluator limits
remain unchanged.

## Explicit exclusions

Coverage is by reachable owned mutation **families**, including partially
published state—not every machine instruction/allocation or arbitrary hook.
Rollback journals, transactions, recovery while callbacks still fail, foreign
file/device effects, externally retained derived aliases, process signals/native
traps and out-of-memory termination are not guaranteed.
The supported ordinary-error reset/rebuild contract is closed; stronger
transactional APIs would be a new separately approved design, not unfinished G1.
