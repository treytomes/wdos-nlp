# Validation and limits

## Reproduce the checks

Use Node 24+ with a compatible WDOS runtime. Explicitly select its checkout;
the runner records Node version/flags and source/runtime hashes.

**Host shell, from the `lisp-wdos` repository root:**

```sh
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs --suite long-run
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs --suite long-run-batch
```

The default selection runs finite import, cognition, ownership, lifecycle,
quota and fault suites in both actual evaluators, plus a compiled 64-step cost
diagnostic: **213 M0 checks**, plus M1 generation/physiology/instance/fault suites.
The legacy cognition suite tests the independent raw
spike; the ownership/lifecycle suites test the selected application adapter.

Long runs are explicit and not silently included in a default pass:

| Suite | Execution | Checks |
| --- | --- | ---: |
| `long-run` | 1,000 separate datums in one compiled VM and lease | 7 |
| `long-run-batch` | 1,000 steps in one compiled script and lease | 7 |

Both verify changing observations and expected goals at every step, one owner,
zero Undo, six base claims/six rules, at most six derived scopes/records/support
contributions, and final KB/scratch cleanup. Neither resets or reboots between
steps. Each retains a 180-second host deadline and 256 MiB worker cap.

For exact suite counts and selection options, see
[the test guide](../../tests/pet/README.md).

## Evidence and integration choice

M0 passed the finite checks and both 1,000-step configurations. The
[M0 issue's evidence section](https://github.com/treytomes/wdos-nlp/issues/11) records the runs and sampled
times. Local `/tmp/opencode/pet-cognition-*` directories contain manifests and
stdout/stderr; these temporary artifacts are not durable repository fixtures.

Retained epoch variants exceeded the deadline, and retained snapshot variants
exhausted the worker heap. Non-retained bounded rebuilding is the selected
passing integration. This comparison is not an Expert bug fix or a demonstrated
internal cause for every failed variant. Do not widen budgets, shorten the gate
or manipulate private history to manufacture a pass.

The cost suite separates observation, inference, query and inspection clock
samples. It is not a physical-latency benchmark or a substitute for the long gate.

## What M0 does not prove

- Procedural organism generation, metabolism, health, aging or death.
- Navigation, action execution, autonomous feeding/sleeping or survival.
- A console UI, native Host+C Continue/Abort behavior or physical input/rendering.
- Learning, unreliable perception, persistent memory or save/restore.
- Multiple pets per VM, indefinite uptime or 10,000-tick survival.

M1's new suites run in both actual evaluators: generation25, physiology30,
instance47 and instance-fault31 checks per evaluator. The fault suite also
executes ten actual-VFS scenarios per evaluator, including pre-effect refusal,
read/write/close/install faults, combined faults and failed cleanup enumeration.
Full finite selection totals479 Lisp checks,
not autonomous survival or physical qualification.
An additional compiled VFS case qualifies the exact canonical-size boundary:
65535/65536 characters admit;65537 refuses with zero writes and preserved state.
Reference verifies65537-character preflight refusal using independently measured
public singleton-writer lengths. M1 caches repeated entry sizes for this bounded
calculation; ordinary distinct-entry domains still use complete public writers.
There are22 VFS scenarios in total (11 per evaluator).
Near-limit reference admission/installation still requires Expert's full
serialization and remains unverified under the unchanged per-form deadline.
`node tests/pet/check-docs.mjs` checks local links and API/template coverage.
Supplementary Lisp line attribution is available with:

```sh
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-coverage.mjs
```

The harness instruments only ephemeral copies of the four M1 source modules
and runs all133 M1 Lisp assertions per evaluator, isolating each
`define-test` body in a fresh VM to preserve the existing per-form deadlines.
It reports merged **instrumentable executable-expression lines**, not JavaScript
or branch coverage. Literal data, binders, documentation strings and generated
record declarations/accessors are not instrumented. Reports include exclusions,
uncovered lines and source/runtime/tool hashes; the prior baseline is unmeasured.
The80% target applies to the reported source-line set; generated record code
remains unattributed. Original uninstrumented regressions remain authoritative.
The default finite runner also executes22 instrumenter checks.

No test launches the personal app or accesses a personal home/init. Explicit
application cancellation and ordinary error cleanup are tested, not every native
crash or physical interruption path.

## Next milestones

M1 supplies deterministic generation/physiology and ephemeral domain instances.
M2 adds the logical habitat
and autonomous survival slice; M3 adds the console laboratory. Experience,
persistence/experiments and optional graphics follow. Keep the simulator
independent of rendering and preserve the observation-to-Expert boundary.

See [the roadmap](../../pet/ROADMAP.md) for tasks and acceptance gates, rather than
treating future milestones as current capabilities.

[Previous: Cognition and ownership](02-cognition.md) · [Guide index](README.md)
