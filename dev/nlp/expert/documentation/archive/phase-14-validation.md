# Phase14/15 — automated candidate acceptance passed

Started **2026-12-20** after documentation commit `0746ef0`. The user authorized
continuing automated tests independently. No physical editor/native launch,
credential access, external live request, installation, publication or push is
part of this run.

## Complete corrected plan — 16/16 passed

**Owner decisions,2026-12-21:** the editor is accepted for now with its documented
mixed physical/automated scope and limitations. The owner-authored editor extension
uses MIT; bundled component licenses/notices are unchanged. Packaging verified
1709/1709 hashes plus the MIT metadata/license and original domain/service notices:
`/tmp/opencode/expert-package-validation-UnyitR/validation.json`.
That later package-integrity run is not a rerun of execution tests against unrelated
peer edits. Scoped native acceptance subsequently passed7/7 with owner sign-off.
The owner selected an in-repository sub-app/library milestone, not standalone
distribution or clean-runtime release; see [final reconciliation](in-repo-qualification.md).

**2026-12-21 physical follow-up:** the user found legitimate diagram output was
refused in the real VS Code host. The generator's escaped graph `<metadata>`
element was missing from the renderer allowlist. Text-only SVG metadata is now
accepted, nested elements remain refused, and43/43 injected renderer checks pass.
Only the disposable extension renderer was updated, with original/hash evidence
preserved in `/home/trey/projects/expert-editor-acceptance-ah3Tdv/renderer-update.json`.
The user subsequently confirmed legitimate SVG rendering; post-fix supporting
automation and delivery passed as recorded below. The16/16 result below
is preserved for its pre-correction snapshot, not blanket qualification of this fix.
See [physical observations](physical-editor-acceptance.md).

**Remaining-check automation:** real Chromium DOMParser/production-renderer
checks passed26/26, including an actual compiled diagram and23 negative cases;
controlled production extension diagnostic/test ownership passed13/13. Evidence:
`/tmp/opencode/expert-real-dom-40N0B8/manifest.json` and
`/tmp/opencode/expert-service-ownership-FtT50l/manifest.json`.
New actual-VM test-refusal validators passed9/9 and12 selected post-fix regression/
delivery gates passed12/12. The18-gate expanded plan includes the two new CLI validators;
these new runs are distinct from the historical16/16 manifest below.

Final post-fix evidence: `/tmp/opencode/expert-phase15-PcIb2F/manifest.json`.
SHA256: `b2bebe1fa40851ae2cb368ecab4c31c2ef2cbc5f9f62f455c2d07b1cb631e006`.
All659 staged files/runtime inputs were unchanged; all368 current non-Markdown
Expert/tooling files matched the stage afterwards. Six unrelated ELIZA peer edits
were preserved and not qualified by this run; see the adjacent `live-comparison.json`.
Final package passed1707/1707 hashes, and delivered execution included the new
negative validators. Evidence:
`/tmp/opencode/expert-package-validation-wecECr/validation.json` and
`/tmp/opencode/expert-delivery-execution-aX5uJ2/manifest.json`.
Physical stale-diagnostic timing remains inconclusive; controlled ownership passed.

Final evidence: `/tmp/opencode/expert-phase15-0RI6mp/manifest.json`.
SHA256: `454ae26f4dd6ae08e55eac78542cd1670d70e5137a878c908f0c8dfcd460e26c`.

The manifest confirms all16 planned gates passed with status0, no subprocess
errors, and all655 staged source files and frozen runtime inputs unchanged.
After completion,564 non-Markdown live inputs matched the passed stage exactly;
subsequent documentation/evidence updates are not part of that frozen delivery.

- Matrix:55 inherited capabilities, preserving historical decisions and pins.
- Catalog:11921/11921 checks across134 validated runs on the historical runtime.
- Current notebook/controller:1122/1122 checks across eight validators.
- Editor:actual compiled test/authoring adapters;24 configuration,40 renderer
  and13 injected-extension checks.
- Diagram selection:36/36 checks across both actual evaluators.
- Phase7:48 fresh target-VM cases against audited frozen independent captures;
  not a fresh MiniScript execution. Phase8/9 differentials also passed.
- Scaling:20/20 workloads; retained update/diagram/series workloads and all
  offline tours passed.
- Package:1702/1702 hashes and exact runtime/refusal contracts. Actual compiled
  editor/tour execution from1702 unchanged delivered inputs passed.

Final package evidence:
`/tmp/opencode/expert-package-validation-XqmnJD/validation.json`.
Final delivered-execution evidence:
`/tmp/opencode/expert-delivery-execution-ruOmkq/manifest.json`.

This closes the planned automated candidate scope, not physical VS Code/Tauri
acceptance, redistribution licensing, full parity or clean-runtime release
certification. Earlier failed runs remain recorded below. No credentials, personal
apps, installation, live requests, publishing or pushes were used.

## Completed focused checks

| Check | Result | Scope |
| --- | --- | --- |
| Notebook file/framing |23/23 | Source-only serialization, strict refusals, marker escaping and limits;396 unchanged staged sources. |
| Actual Lisp protocol |92/92 |46 in each actual evaluator,396 unchanged staged sources and frozen runtime inputs. |
| Explicit editor configuration |24/24 | Absolute paths, standalone Node24+, non-Node/Electron refusal, limits, source/symlink selection, omitted dotfiles and pre-cancellation. |
| Production output renderer |40/40 | Injected DOM fixtures: SVG element/attribute/namespace/ID/reference/size safety, declarations/CSS-escape refusal, ask bounds, Answer/Skip, disposal and replacement. Not browser XML parsing or physical rendering certification. |
| Production extension adapter |13/13 | Injected VS Code/session seams: trust-before-VM, source-only serializer, two-notebook ask ownership, cancellation, configuration/domain change, Stop/Restart, close/dispose. Not an installed extension or actual VM controller test. |
| JavaScript syntax / JSON parsing |159/159 |Current editor, Expert maintainer and tour JS/JSON/notebook inputs parse; scoped `git diff --check` passes. No module execution, VM or platform acceptance. |
| Updated delivery integrity |1702/1702 file hashes |Exact copied/runtime read-only inventory, required source-layout editor modules and fresh/existing/relative/symlink output contracts. |
| Notebook diagram selection |36/36 |18 checks in each actual evaluator: standalone BASE/ALL, invalid selection recovery and text-only multi-command cells. |
| Delivered execution |PASS |Actual compiled editor test/authoring adapters and offline tours executed using1702 unchanged delivered inputs and copied runtime. No installation or physical certification. |
| Plan/selection CLI |6/6 |Default16-gate plan, unknown/missing/duplicate gate refusal and explicit runtime preflight. No VM execution. |

Notebook evidence:

- `/tmp/opencode/expert-phase13-gate-aPaEAR/manifest.json`
- `/tmp/opencode/expert-phase13-gate-78hi0C/manifest.json`

Package evidence:
`/tmp/opencode/expert-package-validation-644ARZ/validation.json`.
The earlier1683-file gate at
`/tmp/opencode/expert-package-validation-4kpEzM/validation.json` and the1679-file
delivery passed their original integrity checks before the new required-input test.
Static evidence: `/tmp/opencode/expert-static-validation-IKkp6Y/manifest.json`.
Updated static evidence:
`/tmp/opencode/expert-static-validation-7CgMSG/manifest.json`.

## Failures found and corrected

Failures remain recorded in tool logs and disposable artifacts; passing reruns
are explicit post-fix executions, not automatic retries counted as equivalence.

1. Renderer JSON `null` ask envelope threw instead of refusing. Validate the
   envelope before field access, bound its JSON/ask fields, and refuse invalid
   Unicode/control data.
2. An old control for a replaced output could consume the newer pending ask.
   Disarm the old controls and require exact pending-owner identity before submit.
3. Literal URL checks admitted escaped CSS `u\72l(//...)`. Refuse backslash/comment
   attribute spellings before DOM import. This is a validator fixture, not evidence
   of any real transmitted request.
4. Config accepted `/usr/bin/true` as a Node executable. Require a standalone Node
   basename before execution, probe the explicitly selected runtime in a stripped
   environment, reject Electron/versions below24, and cache by file identity stamp.
   A dummy Electron-named fixture proves refusal without launching it.
5. Package CLI resolved relative output despite its absolute-path contract.
   Require absolute runtime/output before directory creation.

One new configuration test itself collided with an earlier fixture directory
(`EISDIR`); the disposable fixture path was corrected, with no production change
or weakened assertion.

## Full pre-fix run — retained failure

`/tmp/opencode/expert-phase15-BYkYu3/manifest.json` records **7/10 gates passed**,
all frozen source/runtime inputs unchanged, overall status **automated refusal**.

- Passed: current matrix,11921/11921 historical/current provider catalog,
  1122/1122 current notebook gate, Phase8/9 differential targets,20/20 scaling
  and finite retained update/diagram/series workloads.
- Failed: compiled editor test adapter (selected test did not pass),
  Phase7 differential (source-free stage lacked the original MiniScript checkout),
  offline tours (multi-command `/mermaid all` cell did not emit a draw frame).

A separate diagnostic confirms the pre-rewrite editor path returned code124
after300000ms with no stdout/test summary:
`/tmp/opencode/expert-editor-KLCTOd`. This was a retained deadline failure, not
an assertion failure or permission to extend the VM budget.

The failed manifest and logs are preserved. They do not qualify the corrected
live tree. Follow-up changes being validated:

- The selected-test adapter strips only complete nonselected top-level test
  declarations from its disposable copied file. It preserves real test macros,
  helpers/import paths and quiet main guards, rather than relying on the compiled
  runtime to provide a `test:define-test` macro alias.
- A standalone notebook `/mermaid [BASE|ALL]` owns one graph/draw frame; a
  multi-command cell remains text-only. The tour now puts its diagram in a
  separate cell, and new both-VM fixtures retain the original46-check suite.
- `differential-phase15.mjs` runs the original24 Phase7 target drivers in fresh
  VMs against the audited frozen independent reference captures. It does not
  need a sibling checkout, regenerate expectations or claim a fresh MiniScript
  execution. Historical differential tooling/pins remain unchanged.

Delivery follow-up found another real packaging gap: the maintainer validators
import `nlp/expert/editor` but the original delivery contained only the separate
extension tree. A required-input check failed before execution. The package now
includes the explicit source-layout adapter as well, excluding recursive resources;
a new delivered-execution gate runs actual compiled adapters/tours using copied
source/runtime only. Its subsequent passing execution is recorded below.

## Focused corrected run — retained fixture failure

`/tmp/opencode/expert-phase15-TGWckg/manifest.json` records **7/8 selected gates
passed**, all frozen source/runtime inputs unchanged. This is a subset result,
not full-plan acceptance.

- Passed: actual compiled editor test/authoring adapters,24 configuration,
  40 renderer and13 injected-extension checks,48 source-free Phase7 target
  cases, all offline tours (including the signed-conflict executable), and
  package integrity/refusal checks.
- The new both-VM notebook diagram fixture failed during reading (`unexpected )`),
  not in a production assertion. One extra closing parenthesis was removed;
  the18 assertions/evaluator are unchanged.

Phase7 evidence:
`/tmp/opencode/expert-phase15-differential-uRE6F1/manifest.json`.
The standalone selected-editor diagnostic timed out before its registration
strategy was replaced; the corrected actual compiled adapter now passes. This
does not erase the earlier300-second failure or imply a longer permitted budget.

## Focused diagram and delivered execution — passed

`/tmp/opencode/expert-phase15-qNN86F/manifest.json` records **2/2 selected gates
passed**, with all frozen inputs unchanged. Both evaluators passed18/18 diagram
checks. The delivered editor adapter and offline tours passed from the packaged
source and runtime, with1702 copied inputs unchanged:
`/tmp/opencode/expert-delivery-execution-6dkGjL/manifest.json`.

Plan-only/selection preflight passed6/6 checks:
`/tmp/opencode/expert-plan-validation-tomLyA/manifest.json`.

The subsequent complete corrected16-gate plan passed as recorded above.
Selected successes alone did not substitute for that final execution.

## Reproduction

From the lisp-wdos root:

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/check-phase14-config.mjs
node dev/nlp/expert/check-phase14-renderer.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/check-phase14-extension.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/check-phase15-package.mjs
```

The full Phase15 runner executed on a frozen **pre-fix** copy:

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a \
WDOS_PHASE12_ROOT=/tmp/opencode/wdos-runtime-CP7OWi \
  node dev/nlp/expert/run-phase15.mjs --run
```

It runs heavy VM gates sequentially and retains each result. Its partial outcome
is recorded above, not a pass-all claim. That copy predates the three new editor checks and package
validator now added to the plan; its result cannot qualify the corrected live
tree. Follow-up validation must preserve that distinction.

The historical/selected runs above remain distinct. Subsequent scoped native
acceptance and interim editor acceptance are recorded in
[final reconciliation](in-repo-qualification.md); full parity is not claimed.
