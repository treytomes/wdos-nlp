# Pet development checks

Run `WDOS_ROOT=PATH node tests/pet/run-tests.mjs` from the repository root.
Optional `--vm reference|compiled` and `--suite NAME` select exact cases;
unknown/unsupported selections refuse.

## Quick UI feedback (optional)

From the project root with `WDOS_ROOT` pointing to the [pinned build](../../docs/pet/HANDOFF.md):

```sh
node tests/pet/run-quick.mjs
node tests/pet/run-quick.mjs --suite console-inspect --vm compiled
node tests/pet/test-quick.mjs
```

The first command runs `console-inspect`, `console-layout`, `console-clock` and
`console-memory` in that order using the existing runner on both evaluators.
`--suite` selects one of those four; `--vm` accepts `reference` or `compiled`.
The last command tests the wrapper with synthetic process results only.
Unknown or duplicate options, child failures, and missing, duplicate or malformed
summaries fail the command. Stop at the first failing suite; no retries.

This is **not** the interactive console host, simulation, fault, coverage,
survival or replay suite. A green result is feedback, not release evidence.
Use the unfiltered runner and explicit gates below for qualification.

## Grouped reasoning feedback (optional)

Use the same pinned `WDOS_ROOT` as the authoritative runner. From the project root:

```sh
node tests/pet/test-reasoning-groups.mjs
node tests/pet/run-grouped.mjs --vm reference
node tests/pet/run-grouped.mjs --vm compiled
```

Omitting `--vm` runs both evaluators serially. This command covers **only**
`test-reasoning.lisp`. It reads the original fixtures, refuses an unreviewed
name/order or an unexpected check count, and starts nine fresh VMs per evaluator:
four groups of four cases, then five singletons. The multi-step replacement and
expiry cases remain intact. Each case is followed by a scratch and base-claim
check and a fresh exclusive Expert lease with zero history. An incomplete or
failed transcript stops the command before the next group; the Lisp framework
may still report later cases in the failing group.

This detects specific leaks; it does not prove a VM is pristine. Use
`node tests/pet/run-tests.mjs --suite reasoning` for the independent baseline,
particularly after changing imports or fixture state. Grouped results are not
qualification. The default regression, coverage, survival, replay and CI jobs
are unchanged. Do not combine their totals with these optional checks.

## Grouped coverage diagnostics (optional)

```sh
node tests/pet/test-grouped-coverage.mjs
node tests/pet/run-grouped-coverage.mjs --suite console-layout --vm reference
```

Run with the same pinned WDOS runtime. `--vm` selects `reference` or `compiled`;
omitting it runs both serially. `--suite` selects one instrumented suite and
reports only fixture-level evidence, **not** a whole-project coverage percentage.
Omitting `--suite` requests the full diagnostic workload. Use the ordinary
`run-coverage.mjs` for independent qualification.

Only the reviewed lists in `fixture-policy.mjs` can share a VM. Reasoning uses
the same partition as `run-grouped.mjs`; unlisted suites remain one VM per case.
Grouped fixtures capture common import hits once and reset the hit vector after
each case. Each result includes its own hits plus the common imports. The JSON
records assertion labels and numeric hit IDs against the original line map.
Do not combine evidence from different source or instrumentation revisions.
The parser requires the selected fixtures’ assertions and hit markers in order,
then the exact summary, source path, final hit list and completion marker.
The optional tests compare staging, instrumentation, suite counts and report
calculations against the independent runner. Review both implementations if
those checks flag drift. Neither optional command runs in CI.

## Authoritative suites

| Suite | Checks | Host |
| --- | ---: | --- |
| import | 8 | Both actual evaluators, cold quiet import |
| cognition | 29 | Both, independent legacy reasoning spike |
| ownership | 28 | Both, owned snapshots and foreign-state refusal |
| lifecycle | 26 | Both, scratch cleanup/cancel/copied tick receipts |
| quota | 7 | Both, bounded scratch admission and lease cleanup |
| fault | 7 | Both, inference-fault quarantine and owned cleanup |
| cost | 3 | Compiled script,64-step diagnostic |
| generation | 25 | Both, ordered PRNG/traits, copied state and preference |
| physiology | 30 | Both, exact tick/modes, death, clamping and hysteresis |
| instance | 47 | Both, copies/edits/goals and canonical-size equivalence |
| instance-fault | 31 + 11 VFS scenarios | Both, quarantine/cleanup, policy and VM-specific size bounds |
| world / actions / perception | 33 / 73 / 44 | Both evaluators |
| reasoning / controller / simulation | 73 / 79 / 73 | Both; independent session fixtures |
| simulation-fault | 64 + 7 VFS scenarios | Both, per-effect quarantine and cleanup |
| console-layout / console-clock | 49 / 16 | Adaptive rectangles, tiles, clock and pause rules |
| console / console-break | 12 / 7 | Quiet import, ownership, recovery; additional compiled debugger host |
| console-inspect / console-evidence / console-memory | 19 / 39 / 25 | Recorded actions, proof support, transitions and expiry |
| console-fault / console-input / console-terminal | 9 / 8 / 7 | Failure diagnostics, edge worlds, duplicate Step, terminal state and input fencing |
| console-replay | 8 UI trials + headless baseline | Explicit compiled only; see below |
| survival | 6 continuous trials | Explicit compiled only; 3 seeds, paired traces |
| long-run | 7 | Compiled,1,000 datums in one VM/owner |
| long-run-batch | 7 | Compiled,1,000 steps in one script/owner |

The default runs the finite suites and cost only; it does not silently imply
that the long gates were rerun. No JavaScript physiology/reasoning substitute
is used. The host sends tick commands; all values, inference, goals and invariant
checks execute in Lisp.
The M2 finite selection totals 1,357 Lisp checks and 36 VFS scenarios across both
VMs. The default also runs static dependency and template checks and negative
controls for the survival auditor. The auditor consumes actual Lisp observations;
its synthetic controls never count as trials. For the separate continuous gate run
`WDOS_ROOT=PATH node tests/pet/run-tests.mjs --vm compiled --suite survival`.
The first failure stops the sequence; keep the manifest and captured transcript.
Each trial has 180 seconds and a 256 MiB worker ceiling. See [M2](../../docs/pet/05-simulation.md).

The earlier M1 baseline added 266 Lisp checks to the original 213: 479 total. Ten
actual-VFS scenarios per evaluator supplement—not replace—the Lisp assertions.
One additional compiled-only VFS case measures complete canonical state at
65535/65536/65537 characters: the first two admit, the last refuses before writes
while preserving files/model/dirty status and zero Undo. Integral exponent literals
keep source below16384 bytes while expanding canonical serialization.
Reference additionally measures65537 with a public singleton-writer oracle and
verifies oversized refusal before output-file opening, with preserved state and
cleanup. Near-limit reference admission/installation remains **UNVERIFIED**:
Expert's full serialization exceeds the unchanged per-form deadline.
There are 22 M1 VFS scenarios (11 per evaluator); `PET_CANONICAL_SIZE` reports
the distinct applicability limits. No VM budgets are widened.
Run `node tests/pet/check-docs.mjs` for local link/API/template documentation checks.
The default runner additionally discovers22 source-instrumenter checks.
`WDOS_ROOT=PATH node tests/pet/run-coverage.mjs [--vm reference|compiled]` runs
supplementary actual-VM attribution across M1, M2 and M3 modules, using ephemeral
instrumented copies and each original `define-test` body in an isolated fresh VM.
It runs133 M1 Lisp assertions per evaluator, then merges original filename/line
hits without double counting. It reports instrumentable executable-expression
lines, not branch or host JS coverage; generated record declarations/accessors
are excluded/unattributed and the original baseline remains unmeasured. Original
unmodified suites are still the behavioral gate. JSON reports list exclusions,
uncovered source lines and source/runtime/tool hashes. No VM limits are widened.
The complete fault child has a240s aggregate host deadline for its fresh VMs;
each transcript retains60s and no VM fuel/journal limits are widened.

Long gates use an explicit180s host deadline and unchanged256MiB worker cap.
They verify changing observations, exact goals at every tick, zero Undo,
six rules/six base claims, at most six derived scopes/records/contributions and
cleanup of both KB and VM `/tmp`. Source hashes, selected runtime host hashes,
Node/flags, limits, mode and stdout/stderr are recorded, including failed runs.

`test-cognition.lisp` leaves its legacy domain in a disposable VM for inspection.
`test-ownership.lisp` deliberately ends its final foreign-mutation fixture with
an unreleasable lease rather than resetting caller data. Other lifecycle/quota
fixtures close their own leases and files. No physical UI/survival is qualified.

`test-cost.lisp` separates observation/inference/query/inspection clock samples.
It is not a physical-latency benchmark or a substitute for the changing-tick gate.
The retained-mode deadline/heap failures are preserved; non-retained snapshot
rebuilding is the qualified integration. Do not relax expected counts, limits or
tick totals to turn a failing run into a pass.

## M3 laboratory qualification

See [the laboratory guide](../../pet/README.md) for interactive use. Run the finite suite first. The compiled host uses a disposable WDOS console with synthetic keyboard and pointer events. No personal startup, mounted home, or GUI is required. M3 adds 191 finite Lisp checks per evaluator plus host assertions. Instrumented Lisp coverage does not credit the interactive host scenarios, generated accessors or JS itself. Merge by original file and line, reporting core and UI separately.

Run the long gates separately, one at a time:

```sh
WDOS_ROOT=PATH node tests/pet/run-tests.mjs --vm compiled --suite console-replay
WDOS_ROOT=PATH node tests/pet/run-tests.mjs --vm compiled --suite survival
```

The replay runner compares all 257 seed-42 rows to the archived M2 trace digest and compares the full final public state to a new headless baseline. Two sizes (80×25 and 40×12), Normal and Fast, each paired between counting and real rendering. Each trial must reach Pause, Quit, verified close and successful exit within 180 seconds, in one continuous VM with a 256 MiB old-generation cap (not process RSS). Mere tick output does not qualify a trial. Preserve failed evidence and never combine passing rows from different attempts. The explicit replay command is not included in the default finite suite or current Pet CI workflow.
