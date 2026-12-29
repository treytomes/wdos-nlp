# Phase 3 — explicit forward inference and truth maintenance

**Current update:** [Phase 4](phase-4.md) adds proofs/annotations/export.
The original evidence remains scoped; G2's later exact110-pair post-forward
workload evidence is in `g2-optimization.md`, not part of this Phase3 sign-off. G4's later bounded
policy closure is in `g4-reference.md`. G1's later
ordinary-error reset/rebuild closure is documented in `g1-recovery.md`.

Implemented **2026-12-16**. Phase 3's done criteria are fulfilled for the finite
tested engine/domain scope: both directions coexist, all **124 original forward
checks** retain their source expectations, and closure/retraction/justification
behavior passes in both actual VMs. Not Phase 4 proofs, annotations, persistence,
a session API or full micro-expert parity.

## Optional entries

```lisp
(require "/home/nlp/expert/forward-chaining.lisp")
(expert-assert-spo 'a 'source 'yes)
(expert-defrule (?x answer yes) (?x source yes))
(expert-run-inference)
(expert-eval-query '(?x answer yes) '())
(expert-justifications-for-fact '(a answer yes))

;; This explicit domain load REPLACES this VM's KB, never automatically fires:
(require "/home/nlp/expert/domain/forward.lisp")
(expert-domain-load! "/home/nlp/expert/domains/family")
(expert-domain-run-inference! "2026-12-16")
```

`init.lisp` and `domain/init.lisp` remain **backward-only**. Optional entries are
quiet: no facts, rules, reports, input, network, personal initialization or
automatic inference. Assertions, queries and domain installation do not fire.
`expert-run-inference` returns retained working memory. Justification records are
`(activation-key head (rule rule-index supports) cf supporting-facts)`, not proof
trees. Public/private names follow the frozen owner map; backward's five-argument
`%expert-backward-activation` and forward's four-argument
`%expert-forward-activation` never overwrite each other.

`expert-domain-run-inference! as-of` requires a canonical calendar date for
`years-since`; `#f` is allowed only for date-free evaluation. Invalid dates refuse
before inference. Scoped calendar/value/unifier/adapter parameters restore on
ordinary unwind. There is no implicit wall/monotonic clock.

## Source parity and narrow extensions

Owner-authorized source revision: `9af692cc77d756cd12ad51c3f05708090f0cb6ed`.
The full source suite retains 40 tests/**124 assertions**, including private
alpha/beta identity, dirty-fact dedup, delta join counts, indexes, recency,
aggregates, CF and interval checks. No expected values/tolerances changed.
`adapt-phase2.mjs --forward` generates only the original forward engine/suite,
never Phase 2 artifacts; it is optional maintainer seed generation, not a runtime
dependency or a way to preserve subsequent hand-written extensions.

Preserved mechanisms:

- Head-first canonical variables, shared alpha patterns/beta prefixes, cached
  successful/failed joins, changed pairs only and retraction without new joins.
- Stable salience/specificity/support-recency/rule/match order and activation
  identity; aggregate-local variables do not name activations.
- Retained activation records and support/derived indexes; independent signed
  CF consensus, threshold pruning and surviving base-CF restoration.
- Derived interval intersection, disjoint-support hull fallback, merged firing
  unions, half-open/unbounded endpoints, base/derived union and timed refresh.
- Explicit repeated reconciliation, rule rebuild, pending base retractions,
  dependent-chain withdrawal and existing KB/reset/replacement event direction.
- Source default **1000** positive/negation round limits, repeated-state cycle
  refusal and temporary view/snapshot/memo cleanup.

Domain-scoped ordered nested `and` leaves become shared Rete stages; original rule bodies
remain intact for activation identity/specificity. Other built-ins remain real
backward-evaluator adapters. Optional matching parameters carry term equality,
adapter evaluation and caller context; signatures also include the query unifier.
Policy changes invalidate both alpha candidates **and remembered pair results**.
Default legacy behavior stays exactness-sensitive `equal?`/`expert-unify`, including
its original grouped backward adapters and their support paths.

Domain adapters reuse the actual registered `%expert-domain-constraint-env`
through `expert-eval-query*`: aliases, occurs checks, numeric value equality,
whitelisted nested arithmetic/rounding and explicit calendar years. No host eval
or fake forward evaluator. Domain grouped adapters temporarily disable recursive
rule re-proving and read retained facts; explicit forward rounds supply closure.

The sole Phase 2b runtime change routes existential not through existing
snapshot-aware `%expert-backward-goal-solutions`: backward-only behavior stays
unchanged; forward absence reads snapshot facts, not live recursive rules.
Negated locals never escape. Domain not retains Phase 2b's positive-answer
absence policy, not legacy CF-aware explicit negation. Annotation refusals,
rounding bounds and arbitrary commit-hook limitations remain unchanged.

## State after refusal/interruption

There is **no whole-inference transaction**:

| Path | Actual state/guarantee |
| --- | --- |
| Normal completion | Stable records/indexes/WM; caller views/snapshot restored; memo reset |
| Invalid domain date | Refusal before inference; existing derived state unchanged |
| Ordinary adapter error | Scopes restore rules/view/snapshot/parameters and clear memo; earlier reconciled WM/records may remain |
| Positive round limit | Already reconciled WM/records remain; ordinary scope cleanup runs |
| Negation cycle/round limit | `expert-reset-derived-state` clears derived facts/intervals/records/indexes/memories, restores base CFs; does **not** restore the pre-run derived graph |
| KB replacement notification | Invalidates caches/justifications, not stores; replacing loader resets derived state first (domain loader does) |
| `expert-clear-inference-justifications!` | Clears records/indexes/memories, not WM; use `expert-reset-derived-state` for full derived reset |
| Reference datum interrupt / compiled debugger abort | Ordinary unwind runs dynamic cleanup; no rollback of earlier mutations |
| Compiled debugger continue | Suspended computation remains active; cleanup occurs on later exit |
| CLI timeout/SIGINT/SIGTERM/native trap/forced termination | Isolated VM can be destroyed without Lisp cleanup; no durable rollback/state guarantee |

See wdos manual chapter 6, “Interrupting with Ctrl+C”/“Cleaning up with
dynamic-wind”, and chapter 4, “Running from a native terminal”. Tests inject
ordinary errors and force real library-limit branches with **lowered private
limits**, never widen VM budgets. Physical debugger/signal acceptance is untested.

## Executed evidence

From the lisp-wdos root:

```sh
node dev/nlp/expert/run-phase3.mjs
node dev/nlp/expert/run-phase2b.mjs
node dev/nlp/expert/run-phase2.mjs
node dev/nlp/expert/run-phase1.mjs
node dev/nlp/expert/review-inventory.mjs
```

| Suite | Reference | Compiled |
| --- | ---: | ---: |
| Original forward | **124/124** | **124/124** |
| Lifecycle/coexistence | **54/54** | **54/54** |
| Domain forward/adapters | **80/80** | **80/80** |
| Full frozen family forward | **37/37** | **37/37** |
| **Phase 3** | **295/295** | **295/295** |
| Preserved Phase 2b | **233/233** | **233/233** |
| Preserved Phase 2 | **486/486** | **486/486** |
| Preserved Phase 1 | **30/30** | **30/30** |

Inventory stays ten modules/ten suites/508 unique peer-free mapped bindings;
three frozen family hashes/lengths and Pharo captures are unchanged. Runtime is
adjacent **working-tree** wdos (`WDOS_ROOT` override), Node `v25.8.2`. No runtime/
compiler edits or VM budget changes.

Each selected suite/VM gets a **fresh bounded child** (90s/1MiB output), actual
`typeLines`/Machine kernels, real `/home/nlp/expert` VFS layout and independent
test registration. Compiled host retains its 60s deadline. Exact positive summary/
PASS counts are mandatory; stderr/errors/warnings/no-match/missing summaries refuse.

Full family loads all **54 facts/18 rules/50 schema entries unchanged** and tests
actual forward WM: siblings, uncles/aunts, grandparents, only-child, marriage,
age groups, all 15 ages, binding equality and stable repeated inference. Expected
sets are independently frozen Phase 1 answers, not generated outputs or the
reference's incomplete forward negation. A separate bounded corpus selects the
**two exact parsed frozen temperature rules**, tests forward/real backward
conversions at the existing `1e-6` tolerance, then retracts the reading.
Other witnesses exercise real backward-after-forward rule activation (not just
WM queries), recursive domain answers, existential-local absence, add/retract,
calendar/policy changes, reset/replacement, errors and recovery after cycles.

**Performance limitation:** full-family forward initially exceeded the reference
datum budget; retained-fact adapters/shared conjunction stages now pass without
raising it. Unrestricted all-rule backward re-proving over the populated full
family closure was also attempted and exceeded that budget; the combined workload
is **not certified**. Full-family backward evidence remains Phase 2b's fresh
backward-only suite; Phase 3 coexistence has finite actual legacy/domain
rule-backed witnesses. Do not freeze this limit as desired semantics. Larger
combined proof/performance work remains Phase 6; explanation work remains Phase 4.

Follow-up is actionable in [known-gaps.md](known-gaps.md): **G1** covers inference
failure/recovery, **G2** the missing exact combined-workload reproducer, **G3**
installation/storage/termination guarantees, and **G4** reference rounding evidence.
The Phase 3 passing witnesses do not close those separate gaps.
