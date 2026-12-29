# G3 closure: supported failure contracts, not atomic saves

**Closed 2026-12-17 for ordinary installation/storage failures and the tested
Linux compiled CLI interruption contract.** Neither the save implementation
nor the existing nontransactional API changed. Power-loss durability, native
traps, physical Tauri/browser interruption and arbitrary external-effect rollback
are excluded, not claimed tested.

## Owner-approved prepared qualification — 2026-12-18

**Definitive current qualification:**12/12 passes in the complete8243-check/
94-run Phase9 catalog at `expert-phase9-validation-e0noBF`. Its G3 artifact is
`expert-g3-failures-hyd5pR`, actual metadata `2026-12-18T19:54:51.793Z`.
Separate cold source7219ms; setup11065ms (initialization6704ms, compilation3723ms);
timed readiness925–984ms. Both real8000ms deadline cases exit124 with exact
diagnostics at8102/8100ms wall, preserving schema-only/partial output. All25
modules, original12 source pins,13 production dependencies and runtime hashes
are validated. No cold-source failure was converted to a pass.

Cold source compilation sometimes exhausted the existing8s CLI deadline before
the save was entered. Those failures remain failures, including
`expert-phase9-validation-V3ZrzT` / `expert-g3-failures-uvuAdv` and the identical
pre-cost source fixture. The owner explicitly approved separating preparation
from cancellation execution; this is **not** a widened cold-start guarantee.

The harness now prepares the **same production sources**, not an alternate
writer or pre-initialized VM. `g3-fixture-sources.json` pins all12 original entry
source hashes. The13 literal writer dependencies are traversed and source-hashed;
unsupported top-level requires refuse preparation. In one fresh disposable
writable home, ordinary `compile-file` compiles all13 files and all12 exact entry
fixtures (25 modules), with a separate90s setup deadline /100s watchdog and the
same1MiB stdout/stderr cap. Source and runtime/compiler/CLI hashes are checked
before/after. Compilation must not execute either save destination.

Timed runs start **fresh real CLI processes and writable mounts**. The directory
entry is still `/home` selecting `init.lisp`; that file and the original13
`.lisp` require paths contain the validated compiled bytes. Runtime content-based
loading preserves relative paths and initialization, with no source files on
the production literal load path and no dependency-only cold fallback. Modules
are not executed in the compilation VM and no saved VM/home image is reused.
Preparation records source→module SHA-256 provenance and module sizes; every
timed staging copy is checked again. Existing data/sentinels stay per-case.

All original12 cases, readiness/partial-output/status/diagnostic assertions and
production output seams are unchanged. Ordinary and signal cases keep30s CLI
limits; deadline cases keep8000ms; all retain the45s watchdog and1MiB output cap.
Signals follow committed readiness; deadline cases still wait for the actual
CLI timer. Missing readiness or timeout during preparation is never a pass.
Cold source execution is measured separately using the original ordinary
existing-component control and its30s bound, explicitly not an8s acceptance.

Focused evidence `expert-g3-failures-J8dbQu` passes12/12. Actual metadata date is
`2026-12-18T19:30:40.358Z`: cold source7786ms, setup11374ms, runtime initialization
6886ms and compilation3813ms. Timed readiness925–1020ms; both real8s deadlines
return124 at8103/8107ms process wall, retaining schema-only/partial output.
`preparation.json`, `timed-cases.json` and `results.json` retain the complete
source/module/runtime hashes and separate clocks. These are observed host
times, not numerical cancellation-latency or universal cold-start promises.

The earlier source-only timing evidence below is historical. Canonical save
semantics, G1/G2/G4 and Phase9 Option2/B annotations/identity are unchanged.

## Guarantees callers may rely on

- Domain/schema/consistency validation refuses before installation changes active
  state. Trusted hook failures during commit may leave partial state; repair hooks
  and explicitly reload/reset, rather than assuming rollback.
- Canonical saves validate all three outputs before writes and refuse an existing
  destination. Tests preserve existing domain files and unrelated native files.
- Fresh-domain ordinary failure attempts cleanup of owned output paths. Cleanup
  is best effort; foreign callback output/nonempty directories are not recursively
  deleted. Provider handles close on ordinary unwind in the tested memory host.
- A component write is not transactional: a failure may leave absent, empty or
  partial new output. No automatic overwrite/rename/fsync publication is promised.
- Process cancellation can destroy the VM without Lisp cleanup. A new domain
  directory can contain only `schema.kb`; a new component can contain a prefix.
  Such leftovers are **failed saves**, never complete or durable publication.

Existing data protection is scoped to ordinary application ownership and the
tested hosts. Concurrent hostile writers/provider replacement, callback code that
deliberately alters unrelated files and filesystem/VM defects are not covered.

## Existing ordinary-failure evidence

```sh
node dev/nlp/expert/run-phase4.mjs --suite phase4-storage
node dev/nlp/expert/run-phase4.mjs --suite phase4-provider
```

Historical qualification passed **51 storage checks** and **9 provider checks**;
the current lossless-core storage suite has53 checks per actual evaluator.
They distinguish late validation refusal from an actual hook failure after the
first new fact/claim, then verify reload/recovery. Real MemoryProvider `noSpace`
refusal occurs after schema output; handles close and owned fresh-tree cleanup
is checked. Unowned callback output survives cleanup. Read-only refusal and
fresh `/home`/`/tmp` paths remain covered.

## Added real-process interruption evidence

```sh
node dev/nlp/expert/check-g3-failures.mjs
node dev/nlp/run-expert-tests.mjs --suite g3-failures
```

**12/12 cases pass** against the real `wdos/bin/wdos.mjs` compiled script host:

| Cases | Verified behavior |
| --- | --- |
| Existing component/domain (2) | Refusal, unchanged three-file old domain and unrelated file |
| Ordinary domain failure (1) | Schema written first; failure before facts; owned fresh directory cleaned |
| Ordinary component failure (1) | Closed partial write retained; explicit refusal, no success report |
| SIGINT, SIGTERM, SIGKILL and deadline during domain save (4) | Readiness after closed schema output; no facts/rules or save-success report |
| Same four during component save (4) | Readiness after closed partial output; no complete-save report |

SIGINT exits **130**, SIGTERM **143**, and the real CLI deadline **124**.
SIGKILL is observed as process termination by that signal, not an invented exit
status. Expected diagnostics are checked exactly. Cancellation follows a real
stdout readiness marker, not a sleep or speculative signal during compilation.
The deadline cases also require readiness before expiry. An outer watchdog firing,
oversized capture, missing marker or unexpected status/diagnostic fails the test.

The deliberate interruption occurs **after a closed write** and while the writer
callback awaits input; it establishes partial-save behavior, not native write
atomicity during an individual syscall. Tests allow future successful cleanup
after cancellation but never a falsely completed domain. Observed current
leftovers are schema-only directories and `partial` component contents.

## Isolation and retained evidence

The historical source-only cases copied the expert package into a new
`/tmp/opencode/expert-g3-failures-*` folder, seeds three dummy existing files and
an unrelated sentinel, and runs the real CLI with that folder as its writable
native `/home`. No personal home, source checkout, keys, native app or network.
The only authorized writable mount is this disposable directory.

`dev/nlp/expert/g3-failure-evidence.json` retains statuses, readiness, leftovers,
timings, runtime hashes and capture hashes. Raw stdout/stderr and staged files
remain at its referenced scratch path. The unified runner includes the suite;
the staged-delivery allowlist includes its script/evidence.

Historical source-only case walls were approximately **5.3–8.2 seconds**, including Node/VM
startup and compilation; this is not save latency. Signals and the 8-second
deadline use production CLI handling. No VM limits were increased.

## Permanent exclusions and future features

Closing failure-contract tests does not make saves atomic or crash-durable.
If either is required, design a separate immutable-generation/commit-marker or
verified atomic-replacement API, then test its actual provider and OS guarantees.
Do not infer fsync, rename or power-loss behavior from these Linux CLI tests.
Native traps and physical app lifecycle acceptance remain separate host tests.
