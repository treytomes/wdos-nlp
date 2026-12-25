# M1 model, physiology and instances

The model is pure integer data. A domain instance is a separate owned reasoning
context. M1 does not connect them into a world/action loop; that is M2 work.
All paths below are WDOS virtual paths.

## Reproducible generation

```lisp
(require "/home/pet/physiology.lisp")
(define model (pet-generate 42))
(write (pet-model-state model))
(newline)
(define next-model (pet-physiology-step model 1 'wait #f))
```

`pet-model?` is a boolean recognition predicate. Models have no public setters.
`pet-model-state` returns deeply copied inspection data, not a live mutable alias
or a persistence contract. Physiology and preference functions return new models;
the input stays unchanged. Dead models remain inspectable but cannot advance.

Format/template version is 1. Seeds are exact integers0..2147483646, normalized
to `1 + (seed modulo 2147483646)`. Endpoints intentionally alias: canonical
state matches except for the retained `supplied-seed`. Identity is
`pet-v1-<canonical-seed>`, reproducible rather than globally unique.
Equal-seed instances can have equal IDs without sharing files or model data.

The shared Park–Miller PRNG draws five inclusive integer traits in this order:

| Trait | Range | Use |
| --- | --- | --- |
| metabolism | 8..12 | hunger increase/tick |
| sleep-recovery | 40..60 | energy gain/sleeping tick |
| hunger-entry | 550..650 | rule entry cutoff |
| energy-entry | 250..350 | exhaustion entry cutoff |
| exploration | 10..30 | exploration preference percentage |

Generation begins at the canonical seed and stores its final state. Runtime
begins at `prng-next(canonical-seed)`, independent of generation's draw consumption,
not statistically independent/disjoint. `(pet-exploration-choice model)` draws
uniform0..99 and returns `#(explore-or-wait next-model)`. Values below exploration
choose `explore`. This is not world navigation or a legal action. Only preference
sampling changes runtime PRNG; ticks, files and presentation do not.

## Exact snapshot shape

`pet-model-state` is an ordered alist:

```text
format-version, template-version, supplied-seed, canonical-seed, identity,
traits, configuration, hunger, energy, health, alive, tick, age,
generation-state, runtime-state
```

Traits use the table's order. Configuration is an ordered alist:
`level-max=1000`, `hysteresis-band=100`, `eat-benefit=400`, `move-cost=12`,
`eat-cost=4`, `wait-cost=4`, `starvation-damage=10`,
`sleep-health-recovery=2`, then
`durations=((move . 1) (eat . 2) (sleep . 4) (wait . 1))`.
Levels/ticks/seeds/PRNG are exact integers; alive is boolean.
Initial hunger/energy/health are200/800/1000, tick/age0, alive true.

## Physiology and diagnostic hysteresis

`(pet-physiology-step model next-tick mode completed-eat?)` requires exactly the
next tick, at most2147483647, mode `move`/`eat`/`sleep`/`wait`, and an actual boolean.
True completion requires `eat`. Tick0 is generation, not a metabolic advance.

Each step applies:

1. Successful eat completion reduces hunger400, clamped to zero.
2. Metabolism increases hunger, clamped to1000.
3. Move costs12 energy; eat/wait cost4; sleep gains sleep-recovery. Clamp0..1000.
4. Resulting hunger1000 costs10 health; otherwise sleeping below hunger-release
   gains2 health. Clamp0..1000.
5. Tick/age advance once; health0 is terminal death. Age has no decline effect.

Minimum durations are versioned data, **not enforced by an M1 scheduler**.
The caller supplies mode and successful completion; M2 owns durations, world
preconditions and exactly-once action completion. No food is granted automatically.
The same seed/config/mode sequence gives the same state without a clock or UI.

`(pet-level-hysteresis hunger energy prior-hungry? prior-exhausted?
hunger-entry energy-entry)` returns diagnostic `#(hungry? exhausted?)`.
Require exact levels0..1000, trait-range cutoffs and boolean priors.
Enter hungry at >=entry, leave at <=entry-100; enter exhausted at <=entry,
leave at >=entry+100. The helper never publishes facts or selects goals.
The version1 domain derives needs using measured levels, thresholds and prior
**reconciled proofs**, not helper-produced need assertions.

## Ephemeral editable domain instances

```lisp
(require "/home/pet/instance.lisp")
(call-with-pet-instance 42
  (lambda (instance)
    (write (pet-instance-domain instance))
    (newline)
    (pet-instance-reconcile! instance)
    (write (pet-instance-reasoning instance))
    (newline)))
```

Require a fresh empty Expert VM. One instance owns one exclusive session and a
fresh `/tmp/pet-instance-<counter>` directory. At most16 allocation attempts.
The counter/path is not pet identity. Schema/rules/facts copy the documented
`pet/domain/v1/` template; the root M0 template stays unchanged.
Generated facts contain eight reserved initial measurements/thresholds/prior
flags. No food, bed, need or goal is invented.

| Call | Contract |
| --- | --- |
| `(pet-instance-open seed)` | Acquire a fresh private directory and session. |
| `(pet-instance-model instance)` | Copied initial model snapshot, even dirty/quarantined. |
| `(pet-instance-domain instance)` | Copied ephemeral path, even dirty/quarantined. |
| `(pet-instance-replace-component! instance kind text)` | Validate and replace schema/rules/facts; return its path. |
| `(pet-instance-reconcile! instance)` | Explicit forward inference; unspecified success. |
| `(pet-instance-reasoning instance)` | Clean-only copied `((needs . symbols) (goals . strings))`. |
| `(pet-instance-close! instance)` | Attempt owned cleanup once; true on success, false on repetition. |
| `(call-with-pet-instance seed procedure)` | Callback with ordinary-error/unwind cleanup. |

Need symbols are hungry/exhausted in that order only when a generated-subject
query for `"true"` succeeds. False support alone is not a need. Goal strings are
sorted/unique feed/rest. Dirty/quarantined/closed reasoning refuses, not an empty
answer. Initial M1 instance readings remain fixed: pure physiology does not
implicitly edit the instance. The separate [M2 simulator](05-simulation.md) publishes current observations and prior needs.

## Editing policy and failures

Edits may add compatible schema, auxiliary base evidence and replace rules,
including removing goal support. They cannot retag/remove mandatory declarations,
alter reserved generated inputs, assert derived needs/opportunities/goals as
base facts, or conclude reserved physiological/prior input predicates in rules.
Facts/rules are timeless, certainty1, unspecified-source; clocks, custom
annotations and unused base `has-unit` evidence refuse.

Each candidate is checked against the other two accepted components **before
writing**. Per file:16384 scalars/UTF8 bytes; total49152 scalars; canonical state
<=65536 chars; <=128 claims/rules. No Undo growth, retained mode or VM-budget change.
Incompatible combined edits need individually valid transitions, not private
atomic multi-component publication. Direct file edits alone are not a live KB update.

Pure admission failure leaves accepted state/files unchanged. Write/close,
post-write re-read, install or inference failure quarantines further edits and
reasoning; initial model/path diagnosis remains available until close. Partial
disk writes can differ from accepted state. No atomicity, rollback, concurrent
writer safety or automatic recovery is promised.
Canonical-size preflight uses public singleton writers and scoped size caching
when entries repeat enough to halve writing work. Every duplicate still counts
toward complete serialized size; ordinary distinct-entry domains retain full
public writing. This does not change Expert installation, atomically publish
components or widen reference runtime limits.
Component files are delivered as explicit UTF8 through a scoped binary port;
this keeps write and close refusals separately observable in both evaluators.
Simultaneous delivery/close failures carry both conditions.

Cleanup attempts public session release, known-owned files and the empty directory
once. Unknown entries survive; failure is visible. Partial installation/foreign
mutation can make public release refuse: report residue and use a fresh VM rather
than resetting someone else's state. Even failed close makes the object terminal;
repeated close does not retry unsafe descriptors. Scoped primary errors are
preserved, or combined with cleanup errors when both occur.

## Long-term pets

`/tmp` is ephemeral; reboot is not restore. There is no automatic persistent save.
M5 will provide explicit versioned storage/resumption, preserving stable identity,
simulator/PRNG state and effective per-pet domain edits. Inspection snapshots
never contain leases, ports, UI objects or transient proof identities.

[M1 specification](https://github.com/treytomes/wdos-nlp/issues/12) ·
[Previous: Validation](03-validation.md) · [Guide index](README.md)
