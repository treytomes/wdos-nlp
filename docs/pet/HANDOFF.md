# Pet M1 handoff

## Scope and source

[Accepted M1 issue #12](https://github.com/treytomes/wdos-nlp/issues/12) owns the
contract, approval and delivery record. M1 adds reproducible integer models,
pure caller-driven physiology and owned ephemeral editable Expert domains.
It is not an autonomous world/action executor; that belongs to M2 (#13).

The 42 original Pet runtime, test and guide files are committed-source copies
from local `lisp-wdos` revision `8148394`, not a copy of its dirty working tree.
[source-snapshot.json](source-snapshot.json) records exact hashes before these
handoff additions. The existing GitHub Expert Lisp/domain dependency files match
that revision; unrelated support assets and personal configuration are not added.
No shared Expert code changes, personal init, app launch or deployment are included.
The only original-file handoff edit removes `pet/README.md`'s local link to EDIT,
which is not published here; its original hash remains recorded as provenance.

## Reproduce

Node **24+** and the exact published runtime pin are required:

```sh
git clone https://github.com/treytomes/wdos-nlp.git
git clone https://github.com/treytomes/wdos.git
git -C wdos checkout ada94ca2da7548049b071f3218b218fcb2996ddb
npm --prefix wdos ci
npm --prefix wdos run atlas
cd wdos-nlp
git config core.hooksPath .githooks
mkdir -p /tmp/opencode
WDOS_ROOT="$(realpath ../wdos)" node tests/pet/run-tests.mjs
node tests/pet/check-docs.mjs
WDOS_ROOT="$(realpath ../wdos)" node tests/pet/run-coverage.mjs
```

Before merge, check out `feature/12_pet_m1_handoff` in `wdos-nlp`.
The runtime pin is already published on `feature/31_eliza_handoff_runtime`;
it does not imply that the separate runtime PR has merged.
The selected WASM, reader, kernel and transcript/worker sources match those used
in the original local M1 verification.

Run heavy suites serially, preserve failures, and never increase VM limits or
count skipped checks as passing. The finite runner fails nonzero and discovers
479 Lisp checks, 22 actual-VFS scenarios and 22 instrumenter checks.
No external services, personal home mount or physical devices are needed.

## Qualification and known limits

- AC-1/AC-2: generation suite, PRNG goldens, isolation and copied state.
- AC-3: physiology suite, exact ticks, four modes, clamping/death/hysteresis.
- AC-4/AC-5: instance and instance-fault suites, copied domains, rule-derived
  needs/goals, compatible edits and pre-effect policy/size refusals.
- AC-6: actual-VFS partial acquisition, quarantine, owned cleanup and residue.
- AC-7: finite M0 regressions plus all M1 suites in their stated evaluator scope.
  The two historical 1,000-tick M0 gates are not rerun: shared M0 lifecycle and
  root templates are unchanged from the previously qualified M0 implementation.
- AC-8: documentation checker and prior recorded API/source review; the guide and
  versioned templates document physiology authority, editing and ephemeral loss.

Original local verification passed 479 Lisp checks, 22 VFS scenarios and 22
tooling checks. Supplementary attribution passed 133 assertions per evaluator
and measured 298/309 instrumentable executable-expression lines (96.44%) in
both evaluators and their union. Prior measured set: 287/298 (96.31%).
Generated record code is excluded/unattributed; the original uninstrumented
baseline is unmeasured. This is not branch, host-JS or complete compiler coverage.
The 80% target is descriptive; original uninstrumented tests remain authoritative.

Reference 65,537-character preflight refusal is qualified before writes.
Compiled 65,535/65,536 admission and 65,537 refusal are qualified.
Reference near-limit publication remains unverified: 65,535/65,536 pass M1
preflight but exceed the unchanged reference deadline on public Expert
publication; public owned cleanup succeeds.
[Deferred Expert issue #33](https://github.com/treytomes/wdos-nlp/issues/33)
owns the later investigation. No reference admission pass or private recovery
is implied, and neither the M1 contract nor runtime limits have been weakened.

## Delivery gates

`Pet CI` runs the authoritative finite suite, documentation/syntax checks and
supplementary coverage against the immutable runtime. Its artifacts retain logs,
source fingerprints and line maps. Existing `ELIZA CI` remains untouched.
For this handoff, verify **both** workflows on the merge commit:
`SDD_REQUIRED_WORKFLOWS='Pet CI,ELIZA CI'`.
No repository branch-protection settings are changed.

Issue #12 carries the dated owner approval and final PR/merge/check evidence.
PRs use `Refs #12`, never automatic-closing keywords. Publication, merge,
target-branch checks and explicit completion are separate gates.
