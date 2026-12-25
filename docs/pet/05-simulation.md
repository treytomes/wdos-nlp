# M2 headless simulation

Use a fresh WDOS VM with the repository mounted at virtual `/home` and no other
Expert owner. Load `pet/simulation.lisp` instead of opening a separate M0 or M1
session. The simulation owns the public non-retained Expert session and its
fresh virtual `/tmp` directory. No UI, real clock or player input is required.

```scheme
(require "/home/pet/simulation.lisp")
(define habitat
  '((format-version . 1) (width . 7) (height . 5)
    (terrain (#f #f #f #f #f #f #f) (#f #t #t #t #t #t #f)
             (#f #t #t #t #t #t #f) (#f #t #t #t #t #t #f) (#f #f #f #f #f #f #f))
    (start 3 2) (food (id . "food-1") (position 2 2) (quantity . 1))
    (bed (id . "bed-1") (position 4 2)) (perception-radius . 2)
    (freshness-ticks . 4) (retention-ticks . 16) (food-refill-ticks . 20)
    (minimum-commitment-ticks . 4) (switch-margin . 200) (tick-limit . 2147483647)))
(define sim (pet-simulation-open 42 habitat))
(define initial (pet-simulation-state sim))
(define receipt (pet-simulation-step! sim 1))
(equal? receipt (pet-simulation-step! sim 1)) ; #t, no second effect
(pet-simulation-close! sim)                  ; #t, then #f on repeat
```

Prefer `(call-with-pet-simulation 42 habitat procedure)` for scoped use. The
procedure receives the open simulator; its result is returned after cleanup.
A body failure and cleanup failure are both reported. In manual use close the
handle even after a failed step. Do not reuse a VM with an unresolved fault.

## Data and transitions

Use exactly the ordered keys above. Terrain is row-major with actual booleans,
1–16 cells per axis, zero-based coordinates. Start and supplied resources must
be walkable. Use `#f` for an omitted resource, not `()`. The policy values are
fixed. `pet-world-create` validates and copies the configuration; `pet-world-state`
returns a copy. `pet-world-path` takes terrain, origin and destination and returns
steps excluding the origin. `()` means already there; `#f` means unreachable.

Tick zero senses, reconciles and chooses without metabolism. Each following tick
rechecks legality, completes due effects, advances physiology and refill, senses,
rebuilds current evidence and selects at most one action. Ticks must be consecutive.
Repeating the latest completed tick returns a copy, including after death or at
the limit. Earlier, skipped and out-of-range ticks refuse. No call means no tick.

`pet-simulation-state` returns copied model, world, beliefs, action, commitment,
last receipt, nonrecursive completed frame, bounded event trace, status and fault.
A receipt separates measured readings, timeless base claims, derived claims,
backward proof leaves, forward activation reasons, ranks, rejections, actions,
terminal outcomes, updated readings and public counters. Missing food evidence
is not evidence of absence. The ranker sees beliefs and terrain, not resource
truth. Recovery can clear rest support before a legitimate sleep finishes; the
remaining intervals do not carry a current rest proof.

A failed tick quarantines the handle. Inspect the attempted tick, failed stage,
applied and pending effects and current model tick separately from the saved
completed frame. Even replay refuses. Close attempts only owned cleanup; unknown
entries are preserved. These snapshots are not a durable save or rollback API.

## Validation

From the `wdos-nlp` root set `WDOS_ROOT` to the pinned runtime in [HANDOFF](HANDOFF.md).
Run `node tests/pet/run-tests.mjs` for finite checks, `node tests/pet/check-docs.mjs`
for documentation and `node tests/pet/run-coverage.mjs` for merged executable-line
attribution. Generated record machinery is excluded; no branch coverage is implied.

Run `node tests/pet/run-tests.mjs --vm compiled --suite survival` separately.
This requires two continuous 256-tick runs for each of 1, 42 and 2026, full
feeding and sleep evidence, and identical paired state/action traces. The finite
suite alone cannot certify survival. A deadline failure is not an observed death.
