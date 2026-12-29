# Phase 14 — independent editor integration

Committed as part of `4b93d75`. See [current status](status.md) and
[remaining acceptance work](../TODO.md); completed implementation checklists are
preserved in [migration history](migration-history.md).

**Implementation candidate, testing deliberately deferred.** The user requested
continuing through the remaining phases before testing. No new automated check,
VS Code launch/installation or physical native card has run in this increment.
The Phase13 gate remains historical evidence for its exact qualified inputs,
not qualification of subsequent editor changes.

**Subsequent acceptance update:** the recorded automated plan and post-fix
selected gates passed. The user accepted the editor for now with documented
limitations and separately accepted the isolated Ubuntu/Tauri native walkthrough.
See [results and fixes](phase-14-validation.md),
[editor observations](physical-editor-acceptance.md) and
[in-repository milestone](in-repo-qualification.md). The paragraph above describes
the original implementation increment, not current acceptance.

## Repository layout

The owner moved the extension from `nlp/expert/editor` to `vscode-ext/expert`
on2026-12-21, reserving `vscode-ext/` for independent VS Code extensions.
Extension JavaScript, grammars, metadata and its MIT license move together.
The Lisp library and shared notebook protocol/hosts stay under `nlp/expert`.

Source-tree activation and the test CLI resolve `../../nlp/expert` from the new
extension directory, independent of the process working directory. Prepared
extensions still use explicit `resources/expert` and `resources/fixtures`.
Delivery keeps `vscode-ext/expert` for source-layout maintainer imports and a
separate `extension/` bundle; no legacy `nlp/expert/editor` copy is emitted.
The frozen gate runner stages the new extension directory explicitly.

Historical manifests and physical observations retain their original paths and
hashes. Moving the directory does not imply fresh physical certification,
installation, publication or a runtime/Lisp semantics change.

Relocation checks confirm all13 extension files are present:10 are byte-identical,
and only README, activation-root resolution and default CLI-root resolution
changed. All Expert Lisp files remain byte-identical. Extension syntax, package
entrypoint/grammar/renderer paths and README links pass. Running the new default
CLI from `/tmp/opencode` passed the actual compiled `session-positive` case16/16
without an explicit `--expert` override.

The focused frozen relocation run passed7/7 selected gates: matrix,
configuration, renderer, extension lifecycle, service/test ownership, package
integrity and delivered execution. The delivery exercised default CLI paths
in both `vscode-ext/expert` and the standalone `extension` bundle, plus bundled
extension activation/ownership checks; all1733 copied inputs stayed unchanged.
Evidence: `/tmp/opencode/expert-phase15-ZEJbOv/manifest.json` and
`/tmp/opencode/expert-delivery-execution-A0tnxh/manifest.json`.
This is a selected relocation regression run, not full18-gate or new physical
acceptance.

## Integration decision

`vscode-ext/expert/` at the repository root is an independently named VS Code
extension, separate from the Lisp library. It uses the shared
version1 notebook serializer and compiled headless controller, not MiniScript
and not the installed wdos Lisp extension. `.kbnb` registers as an **optional**
provider; there is no automatic association replacement. `.kb` keeps the compatible
`micro-expert-kb` language ID, comments/brackets/word boundaries and ordinary
predicate/variable/number/schema highlighting; `.grfon` gets its own language.
Enabling two competing grammar providers is a user choice, not resolved by
rewriting another extension's installation or configuration.

The editor owns one fresh VM per notebook. Its host is always offline.
Workspace trust gates all execution/validation/test actions; it does not add a
network backend. The separately supported Phase13 native adapter is not silently
attached to VS Code. No Node HTTP imitation of native authority is introduced.

Absolute runtime and standalone Node24+ paths are explicit configuration.
`projectDir`/`domain` choose copied inputs; no environment, user init/settings,
session image, credentials or runtime PATH discovery. The headless controller
now accepts an explicit `nodePath` while retaining its original default for the
ordinary CLI. This avoids starting Electron as if it were Node.

## Implemented surfaces

- Source-only code/Markdown notebook open/create/save; transient results.
- Serialized, bounded cell submission through the existing controller; failed
  line continuation and distinct engine failure versus transport failure.
- Context-bearing Answer/Skip UI with per-ask random nonce, notebook ownership,
  protocol ID and scalar/size validation. Close/restart/config change cancels work
  and settles asks; late replies have no authority.
- Streamed text with coalesced repaint, failure output, explicit Stop/Restart,
  and no silent recreation of a cancelled VM. Restart confirms unsaved-state loss.
- Mermaid text and a dedicated static SVG renderer. Strict element/attribute/
  namespace/local-reference bounds refuse scripts, foreign objects, styles,
  images, links, entity/doctype declarations and external resources. References
  must name a unique ID in the same SVG. No unsanitized built-in SVG fallback.
- Explicit service-schema description from the actual Lisp schema, and selected
  `.grfon` resolver validation in a fresh compiled offline VM. Current document
  version is checked before categorical diagnostics are published.
- Top-level Lisp `define-test` discovery with file/name filters, Testing-panel
  selection/exclusion, per-case records and fresh compiled execution. Nonselected
  bodies stay inert; zero/missing/multiple/failed summaries and nonzero status
  refuse; no-match is not success. The original core/runtime suite is not renamed
  as extension evidence.
- Separately packaged coexistence dependencies, if selected by the delivery
  tool, are copied into test VMs. Development without them reports missing
  dependencies as failure, never silently imports personal sibling files.

The optional in-console UI is intentionally not implemented: notebook editing
already provides the richer workbench, and the existing bounded line/CLI remains
usable. This avoids another event reader/screen owner and does not block parity.

## Deferred automated acceptance

```sh
WDOS_ROOT=/absolute/current/frozen/wdos node dev/nlp/expert/check-phase14.mjs
node vscode-ext/expert/test-cli.mjs --runtime /absolute/wdos --node /absolute/node \
  --file test-phase8.lisp --name session-positive
```

The candidate check covers file/discovery/configuration invariants and actual
compiled test/service adapters. It is **not** a fake-UI claim of physical VS Code
rendering. Full extension lifecycle/renderer qualification remains a distinct
gate; syntax checks alone would not qualify it either.

Additional automated gates are `check-phase14-config.mjs`,
`check-phase14-renderer.mjs` and `check-phase14-extension.mjs`.
They exercise the production adapter code with explicit injected seams, not an
installed VS Code host. Configuration now verifies a standalone Node24+ executable;
renderer replacement disarms older controls and rejects escaped CSS attributes.

## Reusable separately authorized editor card

The completed walkthrough and interim owner acceptance are recorded in
[physical editor observations](physical-editor-acceptance.md). The following
card remains reusable; unobserved variants are not automatically passed.

Use a new disposable workspace/profile and **Extension Development Host**, not
the personal installed editor. Do not launch/install automatically. Prepare the
extension via `package-phase15.mjs` if a self-contained folder is needed; no VSIX
upload/publication is part of this task.

1. In an untrusted workspace, open/create a notebook. Running cells, validating
   a service, describing the schema and running tests must refuse without a VM.
2. Explicitly trust the disposable workspace and configure the standalone Node
   executable/current frozen runtime. Select this notebook provider with Open With.
3. Run `tours/guided.kbnb`: answer and Skip once, confirm context/failed status,
   then run another cell. Source-only save/reopen must discard output, not source.
4. Run two notebooks; confirm no cross-notebook facts/asks. Queue cells, cancel a
   queued cell, then cancel a running ask. Explicit Restart returns an empty VM;
   an old Answer must not enter it. Stop/close while asking must finish execution.
5. Run `tours/forward-diagram.kbnb`; inspect text/reasons/SVG. Inject script,
   foreignObject, external-image/link/style SVG into a renderer fixture:
   it must visibly refuse with no request/script. Legitimate static output renders.
6. Change runtime/domain configuration and save a selected domain file. Confirm
   the old VM closes and next run loads a fresh copied snapshot. Original inputs
   must not be overwritten.
7. Describe the real service schema, validate a shipped declaration and a poisoned
   one, and edit during validation. A late diagnostic must not attach to a new version.
8. Refresh tests and run one named case. Verify exclusions/no-match and an injected
   nonzero/missing-summary fixture fail visibly. No native HTTP/key access occurs.

Record editor/version/OS/runtime pin and scoped observations. Broader monitor,
input, renderer, platform and native-online acceptance are not inferred.
