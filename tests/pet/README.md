# Pet development checks

Run `WDOS_ROOT=PATH node tests/pet/run-tests.mjs` from the repository root.
Optional `--vm reference|compiled` and `--suite NAME` select exact cases;
unknown/unsupported selections refuse.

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
supplementary actual-VM attribution across M1 and M2 modules, using ephemeral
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
