# Procedural Pet Simulator

**Owned cognition, seeded generation and pure integer physiology.**
M0's adapter remains unchanged; M1 adds generated data-only models and private
editable version1 domain instances. The [M2 headless simulator](../docs/pet/05-simulation.md)
connects a habitat, actions, observations and decision-making. It has no console
application. Finite qualification is not survival acceptance.
The [roadmap](ROADMAP.md) links the specifications and work records.

Read the [Pet guide](../docs/pet/README.md) for getting started, the cognition API
and reproducible validation.
See [M1 model and instances](../docs/pet/04-model-and-instances.md) for the new
pure APIs, generation units, ephemeral copies and edit/failure policy.

## Architecture

Lisp owns world truth and physiology. An observation adapter injects measured
hunger/energy and perceived food/bed affordances. Expert rules derive needs and
opportunities, and backward queries support the authored `feed`/`rest` goals.
The M2 controller selects actions for the executor; no rule reads sensors,
mutates physiology or invents an observation.

`cognition.lisp` uses **public owned-session APIs with non-retained domain
rebuilding**. A changed observation replaces a complete current-facts snapshot
through `expert-session-component!`; this clears fact Undo. The same lease and
rules remain installed. `expert-session-forward!` explicitly reconciles before
queries. There is no private history reset, raw KB mutation or VM-budget change.

`observations.lisp` remains the independent finite legacy spike for comparison.
**Do not use that raw adapter while an owned Pet/Expert session is active.**
The legacy domain assertion compatibility list can contain core-retracted
readings; the application adapter avoids mixing those mutation paths.

## API example

With this repository mounted as virtual `/home`, use a fresh empty VM:

```lisp
(require "/home/pet/cognition.lisp")
(call-with-pet-cognition
  (lambda (c)
    (write (pet-cognition-step! c 0 80 20 "bowl" "bed"))
    (newline)
    (write (pet-cognition-step! c 1 10 90 "bowl" "bed"))
    (newline)))
```

The first receipt has goals `("feed" "rest")`; the second has no supported goals.
These are reasoning fixtures, not executed feeding or sleeping actions.
The callback closes its lease and scratch files on return or ordinary unwind.

Separate operations are `pet-cognition-observe!`, `pet-cognition-reconcile!`,
`pet-cognition-goals`, `pet-cognition-reasons` and `pet-cognition-statistics`.
Queries/reasons refuse dirty state. `pet-cognition-cancel!` explicitly cancels
and closes once; repeated cancellation is inert. This does not certify a real
Host+C chord, native debugger Continue/Abort or physical UI behavior.

## Bounds and time

- One exclusive Expert session in an empty VM; foreign state refuses.
- Fixed subject `"pet"`, six trusted acyclic rules, two baseline thresholds and
  at most four observation claims. At most six derived scopes/records/support
  contributions in the tested closure.
- Hunger/energy are exact integers0..100. Observed object IDs are1..32 printable
  ASCII characters without double quotes; `#f` means not currently observed.
  Quoted IDs remain text, including numeric-looking IDs. Snapshot text is parsed
  as data, never evaluated as Lisp.
- At most two authored goal names; the session's normal depth8 is sufficient
  for the fixed acyclic rules. Admission/inference/ownership failures throw,
  rather than being reported as an unsupported/no-goal answer.
- One private directory under VM `/tmp`, reserved with at most16 attempts.
  One `current-facts.kb` file, at most2048 characters, is replaced—not appended.
  No persistent home, personal init or OS device is accessed by the adapter.
- Normal/error/cancel cleanup deletes only that file and its empty directory.
  Unknown directory entries are never recursively removed. File/close failures
  are visible; there is no atomicity, concurrency protection or rollback claim.
- Current facts are timeless. `pet-cognition-step!` accepts a strictly increasing
  exact tick0..2147483647 and retains one copied receipt, independent of wall time.
  Unchanged observations can advance a tick without another facts write.
  Numeric interval/calendar queries are not used or silently mixed.

Proof identities are transient and rebuilt. Persistent memory/action history
belongs in the Pet model, not Expert Undo. Initial evidence is certainty1 with
unspecified source; annotated perception/learning remains later work.

## M2 simulation tick contract

Tick zero observes and reasons without metabolic advance. Each later integer tick
completes due action effects once, advances physiology/world time, observes,
replaces superseded evidence, reconciles, queries/ranks goals, then starts at most
one new legal action. New actions take at least one tick. Death stops action
selection; pause advances no ticks. Metabolic rates, health, age and hysteresis
are supplied by M1 physiology, not by the M0 adapter.

## Headless tests

From the repository root with Node24+ and an explicitly selected compatible
WDOS checkout:

```sh
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs --vm compiled --suite survival
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs --suite long-run
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs --suite long-run-batch
```

The default runs finite import/cognition/ownership/lifecycle/quota/fault checks in both
actual evaluators plus a compiled cost diagnostic. Long runs are explicit because
each takes roughly1–2 minutes. Each verifies1,000 changing snapshots and goals,
one owner, zero Undo, bounded facts/rules/support records and complete cleanup.

`long-run` uses separate datums in one compiled VM. `long-run-batch` runs the same
Lisp workload as one script. Both keep the180s host deadline and256MiB worker
cap unchanged. No resets/reboots occur between ticks.
The runner stages fresh memory/exact source copies, skips personal initialization
and records stdout/stderr, hashes, host mode, Node version/flags and limits under
`/tmp/opencode/pet-cognition-*`. No physical app is launched.

## Integration findings

Retained32-group/four-group epoch variants failed the180s gate; retained snapshot
variants also exhausted the256MiB worker heap. Those failures remain recorded.
Non-retained bounded rebuilding passed the1,000-step datum and batch gates.
This is an integration choice, **not an Expert bug fix or a proof of the internal
cause of every failed variant**.

The scoped result does not promise indefinite uptime,10,000-tick survival,
multiple organisms, physical latency, learning or portable save/restore.
Template/source compatibility must be explicit before persistence is implemented.

The console laboratory will follow EDIT's design patterns for menus, layout,
damage/recovery and one input loop, without importing EDIT. EDIT is not included
in this source handoff.
